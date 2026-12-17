// Aplica al proyecto iOS generado por Capacitor lo que no cabe en la web: el
// mínimo de iOS 26, el uso en el Mac, el arreglo del rebote del scroll, la declaración de que esto es una aplicación de
// iPhone, el cumplimiento de exportación, el entitlement de los avisos remotos
// y el ciclo de vida por escenas que exige el SDK de iOS 27.
// Es idempotente y se engancha a `npm run sync:ios`.
//
// El «rubber-band» del WKWebView es lo que más delata que dentro hay una web.
// Se quita subclaseando el controlador y poniendo `scrollView.bounces = false`.
//
// El bache conocido: además de crear el `.swift` hay que **registrarlo en el
// `.pbxproj`**. Si no se registra, no se compila, el storyboard apunta a una
// clase que no existe y la aplicación arranca en pantalla negra.

import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const APP_IOS = 'ios/App/App';

if (!existsSync(APP_IOS)) {
  console.log('[patch-ios] ios/ no existe todavía — ejecuta "npx cap add ios" en el Mac. Omitido.');
  process.exit(0);
}

// 0) El mínimo de iOS: 26.0.
//
// Capacitor 7 genera el proyecto y el Podfile con iOS 14.0, y el Xcode actual
// ya no lo admite: cada pod falla con «The iOS deployment target
// 'IPHONEOS_DEPLOYMENT_TARGET' is set to 14.0, but the range of supported
// deployment target versions is…». En casa todos los teléfonos llevan iOS 26,
// así que el mínimo es ese, y no el más bajo que Xcode acepte. Se sube en los tres sitios donde
// vive —el Podfile, el proyecto de la app y cada pod, por el `post_install`— y,
// si el Podfile cambia, se vuelven a instalar los pods, porque `cap sync` ya
// los instaló con el mínimo de antes.
const MINIMO_IOS = '26.0';
const rutaPodfile = 'ios/App/Podfile';
const rutaProyecto = 'ios/App/App.xcodeproj/project.pbxproj';
// Exactamente ese, ni más ni menos: subirlo a mano en Xcode deja fuera
// teléfonos sin necesidad, y el parche lo devuelve a su sitio.
const distinta = (version) => Number.parseFloat(version) !== Number.parseFloat(MINIMO_IOS);

if (existsSync(rutaPodfile)) {
  const antes = readFileSync(rutaPodfile, 'utf8');
  let podfile = antes.replace(/platform :ios, '([\d.]+)'/, (linea, version) => (
    distinta(version) ? `platform :ios, '${MINIMO_IOS}'` : linea
  ));
  const forzar = [
    '  installer.pods_project.targets.each do |target|',
    '    target.build_configurations.each do |config|',
    `      config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${MINIMO_IOS}'`,
    '    end',
    '  end',
  ].join('\n');
  podfile = podfile.replace(
    /build_settings\['IPHONEOS_DEPLOYMENT_TARGET'\] = '[\d.]+'/g,
    `build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${MINIMO_IOS}'`,
  );
  if (!podfile.includes("build_settings['IPHONEOS_DEPLOYMENT_TARGET']")) {
    podfile = /post_install do \|installer\|\n/.test(podfile)
      ? podfile.replace(/post_install do \|installer\|\n/, (cabeza) => `${cabeza}${forzar}\n`)
      : `${podfile.trimEnd()}\n\npost_install do |installer|\n${forzar}\nend\n`;
  }
  if (podfile !== antes) {
    writeFileSync(rutaPodfile, podfile);
    console.log(`[patch-ios] Mínimo de iOS ${MINIMO_IOS} en el Podfile ✅`);
    try {
      execSync('pod install', { cwd: 'ios/App', stdio: 'inherit' });
    } catch {
      console.warn('[patch-ios] ⚠ No se pudo ejecutar «pod install»; ejecútelo a mano en ios/App.');
    }
  } else {
    console.log(`[patch-ios] El Podfile ya pedía iOS ${MINIMO_IOS}.`);
  }
}

if (existsSync(rutaProyecto)) {
  const antes = readFileSync(rutaProyecto, 'utf8');
  const proyecto = antes.replace(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g, (linea, version) => (
    distinta(version) ? `IPHONEOS_DEPLOYMENT_TARGET = ${MINIMO_IOS};` : linea
  ));
  if (proyecto !== antes) {
    writeFileSync(rutaProyecto, proyecto);
    console.log(`[patch-ios] Mínimo de iOS ${MINIMO_IOS} en el proyecto de la app ✅`);
  }
}

// 0 bis) La versión que se ve en la App Store y en TestFlight
// (`MARKETING_VERSION`) y el número de build (`CURRENT_PROJECT_VERSION`). Se
// fijan aquí para que no se pierdan en el siguiente `cap add ios`. **El build
// tiene que subir en cada subida a TestFlight**, aunque la versión no cambie:
// App Store Connect rechaza un build repetido. Se cambia aquí, antes de archivar.
const VERSION_DE_LA_APP = '1.3';
const BUILD_DE_LA_APP = '3';

if (existsSync(rutaProyecto)) {
  const antes = readFileSync(rutaProyecto, 'utf8');
  const proyecto = antes
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${VERSION_DE_LA_APP};`)
    .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${BUILD_DE_LA_APP};`);
  if (proyecto !== antes) {
    writeFileSync(rutaProyecto, proyecto);
    console.log(`[patch-ios] Versión ${VERSION_DE_LA_APP} (${BUILD_DE_LA_APP}) ✅`);
  }
}

// 1) El controlador que desactiva el rebote.
const rutaControlador = join(APP_IOS, 'MainViewController.swift');
const fuente = `import Capacitor

/// Cáscara de la Agenda Familiar.
///
/// Lo único que hace es quitar el rebote del scroll: es el detalle que delata
/// que dentro hay un WKWebView y no una vista nativa.
class MainViewController: CAPBridgeViewController {
    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        webView?.scrollView.bounces = false
    }
}
`;

if (!existsSync(rutaControlador) || readFileSync(rutaControlador, 'utf8') !== fuente) {
  writeFileSync(rutaControlador, fuente);
  console.log('[patch-ios] MainViewController.swift escrito.');
}

// 2) Registrarlo en el proyecto de Xcode.

if (existsSync(rutaProyecto)) {
  let proyecto = readFileSync(rutaProyecto, 'utf8');

  if (proyecto.includes('MainViewController.swift')) {
    console.log('[patch-ios] Ya estaba registrado en Xcode.');
  } else {
    const IDENTIFICADOR_BUILD = 'A6E11DA0000000000000001';
    const IDENTIFICADOR_FICHERO = 'A6E11DA0000000000000002';

    proyecto = proyecto.replace(
      /(\w{24} \/\* AppDelegate\.swift in Sources \*\/ = \{isa = PBXBuildFile;[^\n]*\};\n)/,
      `$1\t\t${IDENTIFICADOR_BUILD} /* MainViewController.swift in Sources */ = {isa = PBXBuildFile; fileRef = ${IDENTIFICADOR_FICHERO} /* MainViewController.swift */; };\n`,
    );
    proyecto = proyecto.replace(
      /(\w{24} \/\* AppDelegate\.swift \*\/ = \{isa = PBXFileReference;[^\n]*\};\n)/,
      `$1\t\t${IDENTIFICADOR_FICHERO} /* MainViewController.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = MainViewController.swift; sourceTree = "<group>"; };\n`,
    );
    proyecto = proyecto.replace(
      /(\w{24} \/\* AppDelegate\.swift \*\/,\n)/,
      `$1\t\t\t\t${IDENTIFICADOR_FICHERO} /* MainViewController.swift */,\n`,
    );
    proyecto = proyecto.replace(
      /(\w{24} \/\* AppDelegate\.swift in Sources \*\/,\n)/,
      `$1\t\t\t\t${IDENTIFICADOR_BUILD} /* MainViewController.swift in Sources */,\n`,
    );

    const registrado =
      proyecto.split(IDENTIFICADOR_BUILD).length - 1 === 2 &&
      proyecto.split(IDENTIFICADOR_FICHERO).length - 1 === 3;

    if (registrado) {
      writeFileSync(rutaProyecto, proyecto);
      console.log('[patch-ios] Registrado en Xcode ✅');
    } else {
      console.warn(
        '[patch-ios] ⚠ No he sabido registrarlo: la plantilla de Capacitor ha cambiado.\n' +
        '            Añádelo a mano en Xcode → clic derecho en App → Add Files to "App" → target App.',
      );
    }
  }
}

// 3) Solo iPhone.
//
// La plantilla de Capacitor deja el proyecto como universal
// (`TARGETED_DEVICE_FAMILY = "1,2"`), y eso tiene una consecuencia que no
// aparece hasta el final: App Store Connect exige capturas de iPad de 13
// pulgadas y no deja enviar sin ellas. Se puede sortear haciéndolas en el
// simulador, pero entonces se publica para iPad una interfaz pensada para el
// pulgar, con las pestañas abajo y una sola columna: capturas honradas de algo
// que nadie ha mirado en esa pantalla.
//
// Así que se declara lo que es: una aplicación de iPhone. Añadir iPad más
// adelante es quitar esta línea y diseñarlo en serio.
if (existsSync(rutaProyecto)) {
  const proyecto = readFileSync(rutaProyecto, 'utf8');

  if (!proyecto.includes('TARGETED_DEVICE_FAMILY = "1,2"')) {
    console.log('[patch-ios] Ya estaba declarada como aplicación de iPhone.');
  } else {
    writeFileSync(
      rutaProyecto,
      proyecto.replaceAll('TARGETED_DEVICE_FAMILY = "1,2"', 'TARGETED_DEVICE_FAMILY = 1'),
    );
    console.log('[patch-ios] Solo iPhone: no se pedirán capturas de iPad ✅');
  }
}

// 3 bis) También en el Mac.
//
// Una aplicación de iPhone corre tal cual en un Mac con Apple Silicon
// («Designed for iPhone»): no es Mac Catalyst ni pide otra interfaz, y sigue
// siendo solo de iPhone. Se declara aquí para que no dependa de que alguien
// lo marque en Xcode; en App Store Connect hay que dejar además marcada la
// disponibilidad en Mac, y en TestFlight se instala desde la app TestFlight
// del Mac.
if (existsSync(rutaProyecto)) {
  const antes = readFileSync(rutaProyecto, 'utf8');
  const proyecto = antes.includes('SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD')
    ? antes.replaceAll('SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = NO;', 'SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = YES;')
    : antes.replace(/^(\s*)TARGETED_DEVICE_FAMILY = ([^;]+);/gm, (linea, sangria) => (
      `${sangria}SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = YES;\n${linea}`
    ));
  if (proyecto !== antes) {
    writeFileSync(rutaProyecto, proyecto);
    console.log('[patch-ios] También en el Mac (Designed for iPhone) ✅');
  } else {
    console.log('[patch-ios] Ya estaba disponible en el Mac.');
  }
}

// 4) Declarar el cumplimiento de exportación en el Info.plist.
//
// Esta aplicación solo usa HTTPS, que es criptografía exenta, pero si no se
// declara, App Store Connect pregunta por ella en **cada** subida y deja la
// build retenida hasta que alguien conteste. Contestarlo aquí, una vez, ahorra
// ese paso en todas las siguientes.
//
// Va en el parche y no a mano en Xcode porque `ios/` no se versiona: escrito a
// mano se perdería en el siguiente `cap add ios`, y volvería la pregunta sin
// que nadie recuerde por qué.
const rutaPlist = join(APP_IOS, 'Info.plist');

if (existsSync(rutaPlist)) {
  const plist = readFileSync(rutaPlist, 'utf8');

  if (plist.includes('ITSAppUsesNonExemptEncryption')) {
    console.log('[patch-ios] El cumplimiento de exportación ya estaba declarado.');
  } else {
    const cierre = plist.lastIndexOf('</dict>');
    if (cierre === -1) {
      console.warn('[patch-ios] ⚠ Info.plist no tiene la forma esperada; declare la exportación en Xcode.');
    } else {
      const declaracion = '\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n';
      writeFileSync(rutaPlist, plist.slice(0, cierre) + declaracion + plist.slice(cierre));
      console.log('[patch-ios] Cumplimiento de exportación declarado ✅');
    }
  }
}

// 4 ter) Los permisos de cámara y de fotos, para los adjuntos de ideas y
// regalos. Sin estas dos claves iOS cierra la aplicación en el momento en que
// se pide la cámara o el carrete, sin preguntar nada: no es un permiso
// denegado, es un cierre. El texto es lo que se lee en el cuadro de permiso.
if (existsSync(rutaPlist)) {
  const PERMISOS = {
    NSCameraUsageDescription: 'Para hacer fotos y adjuntarlas a una idea o a un regalo.',
    NSPhotoLibraryUsageDescription: 'Para elegir fotos del carrete y adjuntarlas a una idea o a un regalo.',
  };
  let plist = readFileSync(rutaPlist, 'utf8');
  const faltan = Object.entries(PERMISOS).filter(([clave]) => !plist.includes(`<key>${clave}</key>`));
  const cierre = plist.lastIndexOf('</dict>');
  if (!faltan.length) {
    console.log('[patch-ios] Los permisos de cámara y fotos ya estaban declarados.');
  } else if (cierre === -1) {
    console.warn('[patch-ios] ⚠ Info.plist no tiene la forma esperada; declare la cámara y las fotos en Xcode.');
  } else {
    const declaracion = faltan.map(([clave, texto]) => `\t<key>${clave}</key>\n\t<string>${texto}</string>\n`).join('');
    plist = plist.slice(0, cierre) + declaracion + plist.slice(cierre);
    writeFileSync(rutaPlist, plist);
    console.log('[patch-ios] Permisos de cámara y fotos declarados ✅');
  }
}

// 4 bis) El nombre que se ve bajo el icono.
//
// Capacitor escribe `appName` en el Info.plist **al generar** el proyecto, y
// `cap sync` no lo renombra después: cambiar `capacitor.config.json` en un
// proyecto ya creado no tiene ningún efecto, y el teléfono sigue enseñando el
// nombre viejo. Eso costó un rechazo de la App Store por la directriz 2.3.8,
// que exige que el nombre de la tienda y el del dispositivo se parezcan.
//
// Se sincroniza aquí, en cada `sync:ios`, para que la única fuente sea
// `capacitor.config.json` y no un campo de Xcode que nadie recuerda haber
// tocado —y que además se perdería en el siguiente `cap add ios`, porque
// `ios/` no se versiona—.
if (existsSync(rutaPlist)) {
  const { appName } = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
  const plist = readFileSync(rutaPlist, 'utf8');
  const clave = /(<key>CFBundleDisplayName<\/key>\s*<string>)([^<]*)(<\/string>)/;
  const puesto = plist.match(clave)?.[2];

  if (!appName) {
    console.warn('[patch-ios] ⚠ capacitor.config.json no tiene appName; el nombre se queda como está.');
  } else if (puesto === appName) {
    console.log(`[patch-ios] El nombre ya era «${appName}».`);
  } else if (puesto !== undefined) {
    writeFileSync(rutaPlist, plist.replace(clave, `$1${appName}$3`));
    console.log(`[patch-ios] Nombre en pantalla: «${puesto}» → «${appName}» ✅`);
  } else {
    const cierre = plist.lastIndexOf('</dict>');
    if (cierre === -1) {
      console.warn('[patch-ios] ⚠ Info.plist no tiene la forma esperada; ponga el nombre en Xcode.');
    } else {
      const declaracion = `\t<key>CFBundleDisplayName</key>\n\t<string>${appName}</string>\n`;
      writeFileSync(rutaPlist, plist.slice(0, cierre) + declaracion + plist.slice(cierre));
      console.log(`[patch-ios] Nombre en pantalla declarado: «${appName}» ✅`);
    }
  }
}

// 5) Los avisos remotos: el entitlement y el reenvío del token.
//
// Es lo único de todo el módulo de avisos que no puede llegar por OTA. Las
// categorías, los botones, sus rótulos, a quién se avisa y qué dice el aviso son
// JavaScript o Worker; esto son dos cosas del binario:
//
//   a) `aps-environment`, sin el cual iOS ni siquiera pide un token.
//   b) El reenvío del token desde el AppDelegate, que la plantilla de Capacitor
//      no trae: sin él, `register()` no falla —simplemente no llega nunca el
//      token— y desde la web parece que Apple no contesta.
//
// Queda un paso que ningún script puede dar: habilitar Push Notifications para
// el App ID en el portal de Apple Developer. Con la firma automática, Xcode lo
// hace solo al leer este entitlement; si la firma es manual, hay que ir.
const rutaEntitlements = join(APP_IOS, 'App.entitlements');

// `development` es el valor para lo que se instala desde Xcode. Al archivar
// para TestFlight o la App Store, la firma lo sustituye por `production`, y
// entonces el Worker tiene que hablar con el APNs de producción: es lo que
// decide `APNS_ENTORNO` en `api/wrangler.toml`. Los tokens de un entorno no
// valen en el otro, y el síntoma es `BadDeviceToken` sin más explicación.
// El segundo entitlement es el que deja marcar un aviso como urgente
// (`interruption-level: time-sensitive`), que es lo que hace que una petición de
// turno atraviese el modo concentración. No hay que pedírselo a Apple ni
// justificarlo —eso es lo de las alertas críticas—: basta con declararlo. Sin
// él, iOS entrega el aviso igual pero como uno corriente, y el fallo no se ve
// hasta que alguien tiene el teléfono en concentración a las siete y media.
//
// El tercero es el de Sign in with Apple. Sin él, «Continuar con Apple» falla
// con `AuthorizationError error 1000` y nada más. Se marcaba a mano en Xcode
// (Signing & Capabilities), y por eso se perdió al borrar `ios/` y volver a
// generarlo: escrito aquí, sobrevive al siguiente `cap add ios`.
const ENTITLEMENTS = {
  'aps-environment': '\t<string>development</string>',
  'com.apple.developer.applesignin': '\t<array>\n\t\t<string>Default</string>\n\t</array>',
  'com.apple.developer.usernotifications.time-sensitive': '\t<true/>',
};

if (!existsSync(rutaEntitlements)) {
  const claves = Object.entries(ENTITLEMENTS)
    .map(([clave, valor]) => `\t<key>${clave}</key>\n${valor}`)
    .join('\n');
  writeFileSync(rutaEntitlements, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${claves}
</dict>
</plist>
`);
  console.log('[patch-ios] App.entitlements escrito (Apple, avisos y urgencia) ✅');
} else {
  // Ya existe —lo habitual si la capacidad se marcó a mano en Xcode—, así que
  // solo se le añade lo que le falte, sin tocar lo que ya diga.
  let plist = readFileSync(rutaEntitlements, 'utf8');
  const faltan = Object.entries(ENTITLEMENTS).filter(([clave]) => !plist.includes(`<key>${clave}</key>`));

  if (!faltan.length) {
    console.log('[patch-ios] App.entitlements ya lo tenía todo.');
  } else {
    const cierre = plist.lastIndexOf('</dict>');
    if (cierre === -1) {
      console.warn('[patch-ios] ⚠ App.entitlements no tiene la forma esperada; añade las claves en Xcode.');
    } else {
      const nuevas = faltan.map(([clave, valor]) => `\t<key>${clave}</key>\n${valor}\n`).join('');
      plist = plist.slice(0, cierre) + nuevas + plist.slice(cierre);
      writeFileSync(rutaEntitlements, plist);
      console.log(`[patch-ios] App.entitlements completado: ${faltan.map(([c]) => c).join(', ')} ✅`);
    }
  }
}

if (existsSync(rutaProyecto)) {
  const proyecto = readFileSync(rutaProyecto, 'utf8');

  if (proyecto.includes('CODE_SIGN_ENTITLEMENTS')) {
    console.log('[patch-ios] El entitlement ya estaba declarado en Xcode.');
  } else {
    // El identificador del paquete solo aparece en las configuraciones del
    // target de la aplicación, que son exactamente aquellas donde tiene que ir
    // el entitlement. No hace falta añadir el fichero al proyecto: esto es una
    // ruta, no un fuente que se compile.
    const conEntitlement = proyecto.replace(
      /(\n(\s*)PRODUCT_BUNDLE_IDENTIFIER = [^;]+;\n)/g,
      (_, linea, sangria) => `${linea}${sangria}CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n`,
    );
    if (conEntitlement === proyecto) {
      console.warn(
        '[patch-ios] ⚠ No he encontrado dónde declarar el entitlement.\n' +
        '            Ponlo a mano: target App → Signing & Capabilities → + Push Notifications.',
      );
    } else {
      writeFileSync(rutaProyecto, conEntitlement);
      console.log('[patch-ios] Entitlement de avisos declarado ✅');
    }
  }
}

const rutaDelegado = join(APP_IOS, 'AppDelegate.swift');

if (existsSync(rutaDelegado)) {
  const delegado = readFileSync(rutaDelegado, 'utf8');

  if (delegado.includes('didRegisterForRemoteNotificationsWithDeviceToken')) {
    console.log('[patch-ios] El reenvío del token de avisos ya estaba.');
  } else {
    const reenvio = `
    // El token que APNs le da a este aparato. Capacitor lo espera por el centro
    // de notificaciones, y su plantilla no trae este reenvío: sin él,
    // \`PushNotifications.register()\` no da error y el token no llega nunca.
    func application(_ application: UIApplication,
                     didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications,
                                        object: deviceToken)
    }

    func application(_ application: UIApplication,
                     didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications,
                                        object: error)
    }
`;
    const cierre = delegado.lastIndexOf('}');
    if (cierre === -1) {
      console.warn('[patch-ios] ⚠ AppDelegate.swift no tiene la forma esperada; añade el reenvío a mano.');
    } else {
      writeFileSync(rutaDelegado, delegado.slice(0, cierre) + reenvio + delegado.slice(cierre));
      console.log('[patch-ios] Reenvío del token de avisos añadido ✅');
    }
  }
}

// 6) Apuntar el storyboard al controlador nuevo.
const rutaStoryboard = join(APP_IOS, 'Base.lproj', 'Main.storyboard');

if (existsSync(rutaStoryboard)) {
  let storyboard = readFileSync(rutaStoryboard, 'utf8');
  const original = 'customClass="CAPBridgeViewController" customModule="Capacitor"';

  if (storyboard.includes(original)) {
    storyboard = storyboard.replace(original, 'customClass="MainViewController" customModuleProvider="target"');
    writeFileSync(rutaStoryboard, storyboard);
    console.log('[patch-ios] Storyboard apuntado. Rebote desactivado ✅');
  } else if (storyboard.includes('MainViewController')) {
    console.log('[patch-ios] El storyboard ya apuntaba al controlador.');
  } else {
    console.warn(
      '[patch-ios] ⚠ El storyboard no tiene la clase que esperaba.\n' +
      '            Ponla a mano: Main.storyboard → clase de la vista → MainViewController.',
    );
  }
}

// 7) El ciclo de vida por escenas.
//
// Compilada con el SDK de iOS 27 (Xcode 27), una aplicación de UIKit que no
// adopta las escenas **no arranca**: se para en `UIApplicationMain` con
// EXC_BREAKPOINT y la consola pide «migrating to the UIKit scene-based life
// cycle». La plantilla de Capacitor 7 es solo de AppDelegate, así que hacen
// falta dos cosas: un `SceneDelegate` y el manifiesto de escenas en el
// Info.plist, que dice qué clase es y qué storyboard carga (el mismo `Main`
// de siempre, con `MainViewController`).
//
// El `SceneDelegate` va dentro de `AppDelegate.swift` y no en un fichero
// propio para no tener que registrar otro fuente en el `.pbxproj`. Con
// escenas, los enlaces que abren la aplicación llegan a la escena y no al
// AppDelegate, así que se reenvían a `ApplicationDelegateProxy`, que es por
// donde Capacitor los espera.
if (existsSync(rutaDelegado)) {
  const delegado = readFileSync(rutaDelegado, 'utf8');

  if (delegado.includes('UIWindowSceneDelegate')) {
    console.log('[patch-ios] El SceneDelegate ya estaba.');
  } else {
    const escena = `

/// El delegado de la escena. El SDK de iOS 27 no arranca una aplicación sin
/// él; la ventana y el controlador los crea el storyboard \`Main\`, que nombra
/// el manifiesto de escenas del Info.plist.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        abrir(connectionOptions.urlContexts)
        if let actividad = connectionOptions.userActivities.first {
            continuar(actividad)
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        abrir(URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        continuar(userActivity)
    }

    private func abrir(_ contextos: Set<UIOpenURLContext>) {
        for contexto in contextos {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: contexto.url, options: [:])
        }
    }

    private func continuar(_ actividad: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: actividad,
                                                        restorationHandler: { _ in })
    }
}
`;
    writeFileSync(rutaDelegado, delegado.trimEnd() + escena);
    console.log('[patch-ios] SceneDelegate añadido ✅');
  }
}

if (existsSync(rutaPlist)) {
  const plist = readFileSync(rutaPlist, 'utf8');

  if (plist.includes('UIApplicationSceneManifest')) {
    console.log('[patch-ios] El manifiesto de escenas ya estaba.');
  } else {
    const cierre = plist.lastIndexOf('</dict>');
    if (cierre === -1) {
      console.warn('[patch-ios] ⚠ Info.plist no tiene la forma esperada; añada el manifiesto de escenas en Xcode.');
    } else {
      const manifiesto = [
        '\t<key>UIApplicationSceneManifest</key>',
        '\t<dict>',
        '\t\t<key>UIApplicationSupportsMultipleScenes</key>',
        '\t\t<false/>',
        '\t\t<key>UISceneConfigurations</key>',
        '\t\t<dict>',
        '\t\t\t<key>UIWindowSceneSessionRoleApplication</key>',
        '\t\t\t<array>',
        '\t\t\t\t<dict>',
        '\t\t\t\t\t<key>UISceneConfigurationName</key>',
        '\t\t\t\t\t<string>Default Configuration</string>',
        '\t\t\t\t\t<key>UISceneDelegateClassName</key>',
        '\t\t\t\t\t<string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>',
        '\t\t\t\t\t<key>UISceneStoryboardFile</key>',
        '\t\t\t\t\t<string>Main</string>',
        '\t\t\t\t</dict>',
        '\t\t\t</array>',
        '\t\t</dict>',
        '\t</dict>',
        '',
      ].join('\n');
      writeFileSync(rutaPlist, plist.slice(0, cierre) + manifiesto + plist.slice(cierre));
      console.log('[patch-ios] Manifiesto de escenas declarado ✅');
    }
  }
}
