"""El armazón que cachea el service worker, y su versión.

Dos maneras de que un cambio en la aplicación no llegue nunca al teléfono, y
las dos son silenciosas: nadie ve un error, simplemente se sigue usando lo
viejo. Esta prueba cierra la primera; la segunda —olvidar subir `VERSION` al
tocar un módulo cacheado— la comprueba `pruebas.yml`, que sí puede mirar el
commit anterior.
"""

from __future__ import annotations

import re
import unittest

from comun import RAIZ

SW = RAIZ / "pwa" / "publico" / "sw.js"


def armazon() -> list[str]:
    texto = SW.read_text(encoding="utf-8")
    bloque = re.search(r"const ARMAZON = \[(.*?)\];", texto, re.S)
    assert bloque, "no se encuentra ARMAZON en sw.js"
    return re.findall(r"'([^']+)'", bloque.group(1))


def _la_sirve_pages(ruta: str) -> bool:
    """¿Responde Pages algo en esa ruta?

    Casi siempre es el fichero tal cual. La excepción son las páginas sueltas
    —privacidad, soporte—, que se cachean **sin** `.html` porque es como las
    sirve Cloudflare Pages: con la extensión responde un 308 hacia la dirección
    corta, y una respuesta redirigida guardada en caché hace fallar la
    navegación que la use.
    """
    fichero = RAIZ / "pwa" / "publico" / ruta.lstrip("/")
    return fichero.exists() or fichero.with_suffix(".html").exists()


class Armazon(unittest.TestCase):
    def test_todo_lo_que_se_cachea_existe(self):
        """`cache.addAll` es todo o nada.

        Una sola ruta que devuelva 404 —un módulo renombrado, una errata—
        rechaza la promesa entera, el service worker no llega a instalarse y
        quien ya tuviera la aplicación abierta se queda con el armazón anterior
        para siempre, sin que nada lo diga.
        """
        faltan = [ruta for ruta in armazon() if ruta != "/" and not _la_sirve_pages(ruta)]
        self.assertEqual(faltan, [], f"sw.js cachea rutas que no existen: {faltan}")

    def test_los_modulos_de_la_aplicacion_estan_en_el_armazon(self):
        """Lo que no se cachea no abre sin red, que es la promesa de la PWA."""
        cacheados = set(armazon())
        publico = RAIZ / "pwa" / "publico"
        sueltos = [
            f"/{modulo.relative_to(publico).as_posix()}"
            for modulo in sorted((publico / "js").rglob("*.js"))
        ]
        self.assertEqual(
            [m for m in sueltos if m not in cacheados], [],
            "hay módulos fuera de ARMAZON en sw.js",
        )

    def test_lo_que_piden_las_paginas_esta_en_el_armazon(self):
        """Estilos, tipografías y demostración: también hacen falta sin red, y
        ninguna página puede depender de un servidor ajeno para pintarse."""
        cacheados = set(armazon())
        publico = RAIZ / "pwa" / "publico"
        piden = {"/demo/registro-demo.json"}
        for hoja in (publico / "css").glob("*.css"):
            piden.add(f"/css/{hoja.name}")
            piden.update(re.findall(r"url\('(/[^']+)'\)", hoja.read_text(encoding="utf-8")))
        self.assertEqual(sorted(piden - cacheados), [], "faltan en ARMAZON en sw.js")
        for pagina in publico.glob("*.html"):
            ajenas = re.findall(r'<link[^>]+href="https?://[^"]+"', pagina.read_text(encoding="utf-8"))
            self.assertEqual(ajenas, [], f"{pagina.name} pide estilos fuera")


if __name__ == "__main__":
    unittest.main()
