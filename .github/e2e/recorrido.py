"""Recorrido temporal de la app compilada, con servidor y sesión simulados."""
import json, sys, time, threading, functools, http.server, datetime
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = sys.argv[1]

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        import os
        if not os.path.exists(self.translate_path(self.path)):
            self.path = '/index.html'
        return super().send_head()

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 4300), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()

ME = dict(user_id='u1', email='padre@example.com', access_status='active', plan=None,
          role='user', expires_at=None, onboarding_completed=True)
USER = dict(id='u1', aud='authenticated', role='authenticated', email='padre@example.com',
            app_metadata={}, user_metadata={}, created_at='2026-01-01T00:00:00Z')

def ex(i, name, **k):
    return dict(exerciseId=i, name=name, sets=2, target='8-10', restSeconds=60, **k)

def rutina(rid):
    return dict(routineId=rid, schemaVersion='1', revision=1, name='Rutina de prueba', sessions=[
        dict(sessionId='s1', label='A', name='Pierna', exercises=[ex('leg-press', 'Prensa de piernas'), ex('lying-leg-curl', 'Curl femoral')]),
        dict(sessionId='s2', label='B', name='Torso', exercises=[ex('pecho', 'Press de pecho')])])

def recorrido(p, sencillo, previo=None):
    log = dict(errores=[], escrituras=[], sin_simular=[])
    workouts = [previo] if previo else []
    b = p.chromium.launch()
    ctx = b.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, locale='es-ES', service_workers='block')
    token = 'aaa.' + __import__('base64').urlsafe_b64encode(json.dumps(dict(sub='u1', exp=int(time.time()) + 3600)).encode()).decode().rstrip('=') + '.bbb'
    session = dict(access_token=token, refresh_token='r', token_type='bearer', expires_in=3600, expires_at=int(time.time()) + 3600, user=USER)
    ctx.add_init_script("localStorage.setItem('sb-rvgzgueoriulirofzlmc-auth-token', %s);" % json.dumps(json.dumps(session)))
    if sencillo:
        ctx.add_init_script("""(()=>{const k=Object.keys(localStorage);if(!localStorage.getItem('__s')){localStorage.setItem('__s','1')}})()""")

    def api(route):
        r = route.request; u = urlparse(r.url); path = u.path
        def ok(body, status=200):
            route.fulfill(status=status, body=json.dumps(body), content_type='application/json',
                          headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
        if r.method == 'OPTIONS': return ok({})
        if 'supabase' in u.netloc:
            return ok(USER if path.endswith('/user') else session if 'token' in path else {})
        path = path.replace('/api/v1', '')
        if r.method in ('POST', 'PUT', 'DELETE', 'PATCH') and path.startswith('/workouts'):
            body = r.post_data_json if r.post_data else None
            log['escrituras'].append((r.method, path, body))
            if r.method == 'DELETE': workouts.clear(); return ok({})
            if body:
                body.setdefault('startedAt', datetime.datetime.utcnow().isoformat() + 'Z')
                workouts[:] = [w for w in workouts if w['workoutId'] != body['workoutId']] + [body]
            return ok(body or {})
        if path == '/me': return ok(ME)
        if path == '/routines/active': return ok(rutina('nueva' if previo else 'r1'))
        if path == '/routines/anterior': return ok(rutina('anterior'))
        if path == '/workouts': return ok(workouts)
        if path == '/exercises' or path in ('/routines', '/running/sessions', '/swimming/sessions'): return ok([])
        if path == '/telemetry/events': return ok({})
        log['sin_simular'].append(r.method + ' ' + path)
        return ok({'detail': 'no simulado'}, 404)

    page_dialogs = []
    ctx.route(lambda u: 'supabase.co' in u or 'onrender.com' in u, api)
    page = ctx.new_page()
    page.on('dialog', lambda d: (print('DIALOGO:', d.message), d.accept()))
    page.on('pageerror', lambda e: log['errores'].append('pageerror: ' + str(e)[:300]))
    page.on('console', lambda m: m.type == 'error' and log['errores'].append(m.text[:300]))
    base = 'http://127.0.0.1:4300'

    def foto(nombre):
        page.wait_for_timeout(900)
        ancho = page.evaluate("document.documentElement.scrollWidth")
        texto = page.evaluate("document.body.innerText")
        botones = page.evaluate("[...document.querySelectorAll('button,a[href]')].filter(e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed').map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ')).filter(Boolean)")
        alto = page.evaluate("document.documentElement.scrollHeight")
        print(f"\n=== [{'sencillo' if sencillo else 'normal'}{' previo' if previo else ''}] {nombre} url={urlparse(page.url).path} ancho={ancho} alto={alto}")
        print('TEXTO:', ' | '.join(l.strip() for l in texto.splitlines() if l.strip())[:1500])
        print('BOTONES:', botones[:40])

    def pulsa(rx):
        import re
        loc = page.get_by_role('button', name=re.compile(rx, re.I)).locator('visible=true')
        if not loc.count():
            print('NO ENCUENTRO', rx); return False
        loc.first.click(); page.wait_for_timeout(700); return True

    def pinta(n):
        foto(n)
        print('CAJAS:', page.evaluate("(()=>{let e=document.querySelector('.screen'),r=[];while(e){const c=getComputedStyle(e);r.push([e.tagName+'.'+e.className,Math.round(e.getBoundingClientRect().height),c.paddingTop,c.paddingBottom,c.marginBottom,c.minHeight]);e=e.parentElement}return r})()"))
        print('FUERA DE PANTALLA:', page.evaluate("[...document.querySelectorAll('.screen button,.easy-nav a')].filter(e=>e.getBoundingClientRect().bottom>innerHeight+1).map(e=>e.innerText.trim())"))
        print('IMG:', page.evaluate("[...document.querySelectorAll('.screen img')].map(i=>[i.getAttribute('src'),i.naturalWidth])"))
    try:
        page.goto(base + '/'); page.wait_for_timeout(3000); pinta('portada')
        pulsa('^empezar$'); pinta('ejercicio')
        pulsa('más peso'); pulsa('más peso'); pulsa('^hecho$'); pinta('descanso')
        pulsa('seguir ya'); pinta('serie 2')
        page.reload(); page.wait_for_timeout(3000); pinta('tras recargar')
        pulsa('^seguir$'); pinta('retomado')
        for n in range(8):
            if pulsa('seguir ya'): continue
            if not pulsa('^hecho$'): break
        pinta('todo hecho')
        pulsa('^terminar$'); pinta('terminado')
        pulsa('volver al inicio'); pinta('inicio despues')
        page.locator('.easy-nav a', has_text='Mis días').click(); page.wait_for_timeout(1500); pinta('mis dias')
        page.locator('.easy-nav a', has_text='Ajustes').click(); page.wait_for_timeout(1500); pinta('ajustes')
    except Exception as e:
        print('FALLO DEL RECORRIDO:', str(e)[:600]); foto('estado al fallar')
    print('\nESCRITURAS:', json.dumps(log['escrituras'][-3:], ensure_ascii=False)[:1500])
    print('N ESCRITURAS:', [(m, p_) for m, p_, _ in log['escrituras']])
    print('ERRORES:', log['errores'][:12])
    print('SIN SIMULAR:', sorted(set(log['sin_simular'])))
    b.close()

with sync_playwright() as p:
    recorrido(p, False)
