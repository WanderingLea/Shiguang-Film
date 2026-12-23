"""Built-in skeuomorphic craft presets across classic/museum/viewer, light/dark/black, and viewports."""
from pathlib import Path
from urllib.parse import urlparse
import json, math, os, struct, wave
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = root / 'app/build/qa-skeuo'
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')

    def serve(route):
        path = root / 'app/src/main/assets' / urlparse(route.request.url).path.lstrip('/')
        if path.is_file():
            route.fulfill(path=str(path))
        else:
            route.abort()

    ctx.route('https://app.local/**', serve)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('https://app.local/index.html')

    # Verify both original themes (3) and craft presets (3) exist and toggle cleanly with persistence.
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    expect(page.locator('.design-choice')).to_have_count(3)
    expect(page.locator('.preset-choice')).to_have_count(4)
    page.screenshot(path=str(out / 'appearance-picker.png'), full_page=True)

    for design in ['classic', 'museum', 'viewer']:
        page.locator(f'.preset-choice[data-value={design}][data-preset=craft]').click()
        page.wait_for_function("d => Appearance.design === d && Appearance.preset === 'craft'", arg=design)
        assert page.evaluate("document.documentElement.dataset.preset === 'craft'")
        page.reload()
        assert page.evaluate("d => Appearance.design === d && Appearance.preset === 'craft' && document.documentElement.dataset.preset === 'craft'", design)
        page.evaluate("screen='settings';settingsTab='appearance';render()")
        expect(page.locator(f'.preset-choice[data-value={design}][data-preset=craft]')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator(f'.design-choice[data-value={design}]')).to_have_attribute('aria-pressed', 'false')

    # Selecting an original theme clears the craft preset cleanly.
    page.locator('.design-choice[data-value=classic]').click()
    page.wait_for_function("() => Appearance.design === 'classic' && !Appearance.preset")
    page.reload()
    assert page.evaluate("!Appearance.preset && !document.documentElement.dataset.preset")

    results = []
    for design in ['classic', 'museum', 'viewer']:
        page.emulate_media(reduced_motion='reduce')
    for theme in ['light', 'dark', 'black']:
            page.evaluate("([d, t]) => { Appearance.setPreset(d, 'craft'); Appearance.setMode(t); }", [design, theme])
            for width, height in [(320, 640), (390, 844), (500, 900)]:
                page.set_viewport_size({'width': width, 'height': height})
                for screen_name in ['cover', 'home', 'clean', 'review', 'trash', 'statistics']:
                    page.evaluate("""s => {
                      if (s === 'clean') start('random');
                      else if (s === 'review') {
                        if (!model.queue().length) start('random');
                        model.decide('delete'); model.navigate(1);
                        const p = model.current(), a = allAlbums().find(x => x.key !== p.albumKey && x.volume === p.volume);
                        if (a) model.decide('move', a);
                        screen = 'review'; render();
                      } else if (s === 'trash') openTrash();
                      else if (s === 'statistics') openStatistics();
                      else { screen = s; render(); }
                      window.scrollTo(0, 0);
                    }""", screen_name)
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (design, theme, width, screen_name)

                    if screen_name == 'clean':
                        clean_info = page.evaluate("""() => {
                          const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
                          const img = document.querySelector('.slide-frame:not([aria-hidden]) img');
                          const css = getComputedStyle(img);
                          return {
                            fit: css.objectFit, filter: css.filter, transform: css.transform, opacity: css.opacity,
                            footerBottom: box(document.querySelector('.proceed-bar')).bottom,
                            viewport: innerHeight
                          };
                        }""")
                        assert clean_info['fit'] == 'contain' and clean_info['filter'] == 'none' and clean_info['transform'] == 'none' and clean_info['opacity'] == '1', clean_info
                        assert clean_info['footerBottom'] <= height + 1, (design, theme, width, clean_info)

                        if design == 'viewer':
                            viewer_info = page.evaluate("""() => {
                              const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
                              const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));
                              const m = document.querySelector('.slide-frame:not([aria-hidden]) .adaptive-mount');
                              const i = m.querySelector('img'), b = box(i);
                              const edges = [...document.querySelectorAll('.lens-edge')].map(box);
                              return {
                                feedH: box(document.querySelector('.viewer-feed-window')).h,
                                edgeOverlap: edges.map(e => overlap(e, b)),
                                paperOverlap: edges.map(e => overlap(e, box(m))),
                                labelFont: getComputedStyle(m.querySelector('.film-edge-label')).fontSize,
                                mountTransform: getComputedStyle(m).transform
                              };
                            }""")
                            assert viewer_info['feedH'] <= 52, viewer_info
                            assert max(viewer_info['edgeOverlap']) < 0.01, viewer_info
                            assert max(viewer_info['paperOverlap']) > 0, viewer_info
                            assert viewer_info['labelFont'] == '9px' and viewer_info['mountTransform'] == 'none', viewer_info

                    if width == 390 and theme in ('light', 'dark') and screen_name in ('cover', 'home', 'clean'):
                        page.screenshot(path=str(out / f'{design}-{theme}-{screen_name}.png'))

                # Sticky settings header consistency
                tops = []
                for tab in ['exclude', 'pins', 'performance', 'appearance', 'recycle', 'about']:
                    page.evaluate("t => { screen = 'settings'; settingsTab = t; render(); window.scrollTo(0, 0); }", tab)
                    tops.append(page.locator('.setting-segment').bounding_box()['y'])
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (design, theme, width, tab)
                assert max(tops) - min(tops) < 1, (design, theme, width, tops)
                results.append([design, theme, width, tops])

            # Compact home & WebView-safe viewer typography on 411x731 (clean home without pending draft banners)
            page.set_viewport_size({'width': 411, 'height': 731})
            page.evaluate("model.state.draft = {}; model.state.queue = []; model.state.history = []; screen = 'home'; mode = 'month'; render(); window.scrollTo(0, 0)")
            assert page.locator('[data-action=group]').first.bounding_box()['y'] < 600, (design, theme)
            if design == 'viewer':
                vh = page.evaluate("""() => {
                  const box = document.querySelector('.viewer-miniature'), span = box.querySelector(':scope > span');
                  const bRect = box.getBoundingClientRect(), sRect = span.getBoundingClientRect(), sCss = getComputedStyle(span);
                  const note = document.querySelector('.viewer-home .bottom-note'), ns = note.querySelector('span');
                  return {
                    ws: sCss.whiteSpace, font: parseFloat(sCss.fontSize), h: span.offsetHeight, lh: parseFloat(sCss.lineHeight),
                    inside: sRect.left >= bRect.left && sRect.right <= bRect.right && sRect.top >= bRect.top && sRect.bottom <= bRect.bottom,
                    display: getComputedStyle(note).display,
                    gap: ns.getBoundingClientRect().left - note.getBoundingClientRect().left,
                    frameFont: parseFloat(getComputedStyle(document.querySelector('.sleeve-frame small')).fontSize)
                  };
                }""")
                assert vh['ws'] == 'nowrap' and vh['font'] >= 10 and vh['h'] <= vh['lh'] + 2 and vh['inside'], vh
                assert vh['display'] == 'flex' and vh['gap'] > 80 and vh['frameFont'] >= 10, vh

    # SlideMounts classic realistic mode remains unaffected inside viewer+craft.
    page.set_viewport_size({'width': 390, 'height': 844})
    page.evaluate("Appearance.setPreset('viewer', 'craft'); Appearance.setMode('light'); SlideMounts.setMode('realistic'); start('random')")
    assert page.locator('.viewer-thumb.active .mount-brand').evaluate('(e) => getComputedStyle(e).fontSize') == '10px'

    # Regression 1 & 2: viewer/museum .time-tabs text-shadow removal and museum+craft symmetrical padding/gaps.
    for design, preset, theme in [('viewer', '', 'light'), ('viewer', 'craft', 'light'), ('viewer', 'craft', 'dark'), ('museum', '', 'light'), ('museum', 'craft', 'light'), ('museum', 'craft', 'dark'), ('museum', 'modern', 'light'), ('museum', 'modern', 'dark')]:
        tabs_metrics = page.evaluate("""([d, p, t]) => {
          if (p) Appearance.setPreset(d, p); else Appearance.setDesign(d, '');
          Appearance.setMode(t);
          mode = 'day'; screen = 'home'; render(); window.scrollTo(0, 0);
          const tabs = document.querySelector('.time-tabs');
          const tRect = tabs.getBoundingClientRect();
          const btns = [...tabs.querySelectorAll('button')];
          const rects = btns.map(b => b.getBoundingClientRect());
          return {
            shadows: btns.map(b => getComputedStyle(b).textShadow),
            activeCount: btns.filter(b => b.classList.contains('active')).length,
            leftPad: rects[0].left - tRect.left,
            rightPad: tRect.right - rects[rects.length - 1].right,
            topPad: rects[0].top - tRect.top,
            bottomPad: tRect.bottom - rects[0].bottom,
            adjGap: rects[1].left - rects[0].right
          };
        }""", [design, preset, theme])
        assert tabs_metrics['activeCount'] == 1, (design, preset, theme, tabs_metrics)
        if design == 'viewer' or preset == 'craft':
            assert all(s == 'none' for s in tabs_metrics['shadows']), (design, preset, theme, tabs_metrics)
        if design == 'museum' and preset in ('craft', 'modern'):
            assert tabs_metrics['leftPad'] >= 4 and tabs_metrics['rightPad'] >= 4, (theme, tabs_metrics)
            assert abs(tabs_metrics['topPad'] - tabs_metrics['bottomPad']) <= 2, (theme, tabs_metrics)
            assert tabs_metrics['adjGap'] >= 4, (theme, tabs_metrics)
        if design == 'museum' and not preset:
            assert tabs_metrics['adjGap'] >= 4, (theme, tabs_metrics)

    # Regression 3: fixed uniform width/height on destination album chips regardless of character count (1, 2, 8 chars).
    saved_albums_state = page.evaluate("""() => {
      start('random');
      const snap = { customAlbums: JSON.parse(JSON.stringify(model.state.customAlbums)), pins: [...model.state.pins] };
      const vol = (model.current() && model.current().volume) || 'external_primary';
      const addedKeys = [];
      for (const name of ['艺', '风物', '旅行摄影与日常记忆']) {
        const path = 'Pictures/__qa_' + name + '/';
        const key = Gallery.albumKey(vol, path);
        if (!allAlbums().some(a => a.key === key)) model.state.customAlbums.push({ key, name, path, volume: vol });
        if (!model.state.pins.includes(key)) model.state.pins.unshift(key);
        addedKeys.push(key);
      }
      render();
      return snap;
    }""")
    for design, preset in [('classic', ''), ('classic', 'craft'), ('museum', ''), ('museum', 'craft'), ('museum', 'modern'), ('viewer', ''), ('viewer', 'craft')]:
        chips = page.evaluate("""([d, p]) => {
          if (p) Appearance.setPreset(d, p); else Appearance.setDesign(d, '');
          Appearance.setMode('light');
          screen = 'clean'; render();
          const els = [...document.querySelectorAll('.album-bar .album-chip:not(.more)')];
          const more = document.querySelector('.album-bar .album-chip.more');
          return {
            items: els.map(e => { const r = e.getBoundingClientRect(); return { label: e.textContent.trim(), w: r.width, h: r.height }; }),
            moreW: more ? more.getBoundingClientRect().width : 0
          };
        }""", [design, preset])
        widths = [c['w'] for c in chips['items']]
        heights = [c['h'] for c in chips['items']]
        assert len(widths) >= 3, (design, preset, chips)
        assert max(widths) - min(widths) < 0.5, (design, preset, chips)
        assert max(heights) - min(heights) < 0.5, (design, preset, chips)
        assert chips['moreW'] > 0, (design, preset, chips)
        if preset == 'craft':
            page.locator('.album-bar').screenshot(path=str(out / f'regression-albums-{design}.png'))
    page.evaluate("""s => {
      model.state.customAlbums = s.customAlbums;
      model.state.pins = s.pins;
    }""", saved_albums_state)

    # Regression 4: native-edge status bar cap fusion and full-bleed cover.
    page.evaluate("""() => {
      document.documentElement.classList.add('native-edge');
      onNativeInsets(32);
      Appearance.setPreset('museum', 'craft');
      Appearance.setMode('light');
    }""")
    cover_cap = page.evaluate("""() => {
      screen = 'cover'; render();
      const cap = document.getElementById('statusCap');
      const appRect = document.getElementById('app').getBoundingClientRect();
      return { hidden: cap.hidden, display: getComputedStyle(cap).display, coverOpen: document.getElementById('app').classList.contains('cover-open'), appY: appRect.y, appH: appRect.height };
    }""")
    assert cover_cap['hidden'] and cover_cap['coverOpen'] and abs(cover_cap['appY']) < 0.5 and cover_cap['appH'] >= 843, cover_cap

    classic_cover_cap = page.evaluate("""() => {
      Appearance.setPreset('classic', 'craft');
      screen = 'cover'; render();
      const cap = document.getElementById('statusCap');
      const appRect = document.getElementById('app').getBoundingClientRect();
      return { hidden: cap.hidden, coverOpen: document.getElementById('app').classList.contains('cover-open'), appY: appRect.y };
    }""")
    assert classic_cover_cap['hidden'] and classic_cover_cap['coverOpen'] and abs(classic_cover_cap['appY']) < 0.5, classic_cover_cap

    page.evaluate("Appearance.setPreset('museum', 'craft'); Appearance.setMode('light');")
    for s_name in ['home', 'clean', 'review', 'settings']:
        cap_info = page.evaluate("""s => {
          if (s === 'clean') start('random');
          else if (s === 'settings') { screen = 'settings'; settingsTab = 'exclude'; render(); }
          else { screen = s; render(); }
          const cap = document.getElementById('statusCap');
          const cRect = cap.getBoundingClientRect();
          const appRect = document.getElementById('app').getBoundingClientRect();
          const top = document.querySelector('#app .top');
          const tRect = top ? top.getBoundingClientRect() : null;
          return {
            hidden: cap.hidden,
            display: getComputedStyle(cap).display,
            bg: getComputedStyle(cap).backgroundColor,
            capY: cRect.y,
            capH: cRect.height,
            appY: appRect.y,
            appLeft: appRect.left,
            appRight: appRect.right,
            topH: tRect ? tRect.height : 0,
            topTop: tRect ? tRect.top : 0,
            topLeft: tRect ? tRect.left : 0,
            topRight: tRect ? tRect.right : 0,
            topShadow: top ? getComputedStyle(top).boxShadow : ''
          };
        }""", s_name)
        assert not cap_info['hidden'] and cap_info['display'] != 'none', (s_name, cap_info)
        assert abs(cap_info['capY']) < 0.5 and cap_info['capH'] >= 32, (s_name, cap_info)
        assert 31.5 <= cap_info['appY'] <= 32.5, (s_name, cap_info)
        if s_name == 'home':
            assert cap_info['bg'] == 'rgb(239, 234, 218)', cap_info
        if s_name in ('home', 'clean'):
            assert 'inset' not in cap_info['topShadow'], (s_name, cap_info)
        if s_name == 'clean':
            assert abs(cap_info['topTop'] - cap_info['appY']) < 0.5, cap_info
            assert abs(cap_info['topLeft'] - cap_info['appLeft']) < 0.5, cap_info
            assert abs(cap_info['topRight'] - cap_info['appRight']) < 0.5, cap_info

    for d_name, s_name in [('viewer', 'home'), ('viewer', 'clean'), ('classic', 'clean')]:
        cap_check = page.evaluate("""([d, s]) => {
          Appearance.setPreset(d, 'craft');
          Appearance.setMode('light');
          if (s === 'clean') start('random'); else { screen = 'home'; render(); }
          const cap = document.getElementById('statusCap');
          const top = document.querySelector('#app .top');
          return {
            hidden: cap.hidden,
            bg: getComputedStyle(cap).backgroundColor,
            topShadow: top ? getComputedStyle(top).boxShadow : ''
          };
        }""", [d_name, s_name])
        assert not cap_check['hidden'] and cap_check['bg'] not in ('', 'rgba(0, 0, 0, 0)', 'transparent'), (d_name, s_name, cap_check)
        assert 'inset' not in cap_check['topShadow'], (d_name, s_name, cap_check)

    page.evaluate("document.documentElement.classList.remove('native-edge'); onNativeInsets(0); syncStatusSurface();")

    # Regression 5: distinct dark palettes, tactile keycap press (zero hit-box shift),
    # live decorative mechanical parts (craft-only, zero photo overlap), bespoke cover transitions, and acoustic separation.
    dark_caps = {}
    for d_name in ['classic', 'museum', 'viewer']:
        dark_caps[d_name] = page.evaluate("""d => {
          Appearance.setPreset(d, 'craft');
          Appearance.setMode('dark');
          screen = 'home'; render();
          const root = getComputedStyle(document.documentElement);
          const surface = document.querySelector('#app').firstElementChild;
          const cap = getComputedStyle(surface).getPropertyValue('--status-cap').trim();
          return { cap, mint: root.getPropertyValue('--mint').trim() };
        }""", d_name)
    assert dark_caps['museum']['cap'] == '#231a15' and dark_caps['viewer']['cap'] == '#23272c', dark_caps
    assert dark_caps['museum']['mint'] != dark_caps['viewer']['mint'], dark_caps

    # Verify decorative hardware visibility isolation (hidden outside craft, visible & non-overlapping inside craft).
    mech_map = {
        'classic': '.craft-sprocket-wheel',
        'museum': '.craft-museum-vernier',
        'viewer': '.craft-knurled-wheel',
    }
    for d_name, sel in mech_map.items():
        orig_disp = page.evaluate("""([d, s]) => {
          Appearance.setDesign(d, ''); Appearance.setMode('light'); start('random');
          const el = document.querySelector(s);
          return el ? getComputedStyle(el.closest('.craft-film-mech,.craft-museum-vernier,.craft-viewer-mech') || el).display : 'missing';
        }""", [d_name, sel])
        assert orig_disp == 'none', (d_name, sel, orig_disp)

        craft_mech = page.evaluate("""([d, s]) => {
          Appearance.setPreset(d, 'craft'); Appearance.setMode('light'); start('random');
          const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
          const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));
          const el = document.querySelector(s);
          const img = document.querySelector('.slide-frame:not([aria-hidden]) img');
          const host = el.closest('.craft-film-mech,.craft-museum-vernier,.craft-viewer-mech') || el;
          return {
            rect: box(el),
            pe: getComputedStyle(host).pointerEvents,
            imgOverlap: overlap(box(el), box(img))
          };
        }""", [d_name, sel])
        assert craft_mech['rect']['w'] > 0 and craft_mech['rect']['h'] > 0, (d_name, craft_mech)
        assert craft_mech['pe'] == 'none' and craft_mech['imgOverlap'] < 0.01, (d_name, craft_mech)

    # Tactile keycap depression keeps <button> hit box fixed while depressing inner .action-circle.
    page.emulate_media(reduced_motion='no-preference')
    for d_name in ['classic', 'museum', 'viewer']:
        press_check = page.evaluate("""d => {
          Appearance.setPreset(d, 'craft'); Appearance.setMode('light'); start('random');
          const btn = document.querySelector('.clean .action.keep');
          const cap = btn.querySelector('.action-circle');
          const beforeBtn = btn.getBoundingClientRect();
          btn.classList.add('is-pressed');
          const afterBtn = btn.getBoundingClientRect();
          const capTransform = getComputedStyle(cap).transform;
          btn.classList.remove('is-pressed');
          return {
            dx: Math.abs(afterBtn.x - beforeBtn.x),
            dy: Math.abs(afterBtn.y - beforeBtn.y),
            dw: Math.abs(afterBtn.width - beforeBtn.width),
            dh: Math.abs(afterBtn.height - beforeBtn.height),
            capTransform
          };
        }""", d_name)
        assert max(press_check['dx'], press_check['dy'], press_check['dw'], press_check['dh']) < 0.1, (d_name, press_check)
        assert press_check['capTransform'] != 'none', (d_name, press_check)

    # Viewer + craft live mechanical parts animate in lockstep (520ms) during slide transport.
    page.evaluate("Appearance.setPreset('viewer', 'craft'); Appearance.setMode('light'); start('random'); navigateFrame(1)")
    page.wait_for_function('() => advancing')
    viewer_mech_motion = page.evaluate("""() => {
      filmAnimations.forEach(a => { a.pause(); a.currentTime = 260; });
      return filmAnimations.map(a => ({ cls: a.effect.target.className, dur: a.effect.getTiming().duration }));
    }""")
    page.evaluate('filmAnimations.forEach(a => a.finish())')
    page.wait_for_function('() => !advancing')
    motion_classes = {m['cls'] for m in viewer_mech_motion}
    assert {'viewer-plunger', 'craft-detent-pin', 'craft-knurled-wheel', 'lamp-led'}.issubset(motion_classes), viewer_mech_motion
    assert all(m['dur'] == 520 for m in viewer_mech_motion), viewer_mech_motion

    # Bespoke cover opening completes cleanly across all 3 designs (both default and craft presets) + swipe-to-open gestures.
    for preset_name in ['', 'craft']:
        for d_name in ['classic', 'museum', 'viewer']:
            hw = page.evaluate("""([d, p]) => {
              Appearance.setDesign(d, p); Appearance.setMode('light'); screen = 'cover'; render();
              return {
                classic: !!document.querySelector('.cover-clasp-strap') && document.querySelectorAll('.cover-corners i').length === 4,
                museum: !!document.querySelector('.archive-ribbon .ribbon-left') && !!document.querySelector('.archive-ribbon .ribbon-right'),
                viewer: !!document.querySelector('.viewer-case-seam') && !!document.querySelector('.viewer-case-led') && document.querySelectorAll('.viewer-case-latches i').length === 2,
              };
            }""", [d_name, preset_name])
            assert hw[d_name], (d_name, preset_name, hw)
            page.locator('.open-album').click()
            page.wait_for_function("() => !openingCover && screen === 'home'", timeout=5000)

    for d_name, x1, y1, x2, y2 in [('classic', 310, 420, 140, 420), ('museum', 195, 620, 195, 430), ('viewer', 195, 620, 195, 430)]:
        page.evaluate("d => { Appearance.setPreset(d, 'craft'); Appearance.setMode('light'); screen = 'cover'; render(); }", d_name)
        cov = page.locator('.album-cover')
        cov.dispatch_event('pointerdown', {'pointerId': 41, 'clientX': x1, 'clientY': y1, 'isPrimary': True, 'pointerType': 'touch'})
        cov.dispatch_event('pointermove', {'pointerId': 41, 'clientX': (x1 + x2) / 2, 'clientY': (y1 + y2) / 2, 'isPrimary': True, 'pointerType': 'touch'})
        cov.dispatch_event('pointerup', {'pointerId': 41, 'clientX': x2, 'clientY': y2, 'isPrimary': True, 'pointerType': 'touch'})
        page.wait_for_function("() => !openingCover && screen === 'home'", timeout=5000)

    # Acoustic separation across classic (warm leather), museum (cardstock/wood), viewer (metal click).
    def zcr_hz(wav_path):
        with wave.open(str(wav_path)) as w:
            vals = struct.unpack('<' + 'h' * w.getnframes(), w.readframes(w.getnframes()))
            crossings = sum(1 for a, b in zip(vals, vals[1:]) if (a < 0 <= b) or (b < 0 <= a))
            return crossings * w.getframerate() / (2 * len(vals)), len(vals) / w.getframerate()

    sounds_dir = root / 'app/src/main/assets/sounds'
    c_zcr, _ = zcr_hz(sounds_dir / 'classic_press.wav')
    m_zcr, _ = zcr_hz(sounds_dir / 'museum_press.wav')
    v_zcr, _ = zcr_hz(sounds_dir / 'viewer_press.wav')
    assert c_zcr < m_zcr < v_zcr, (c_zcr, m_zcr, v_zcr)
    _, vm_dur = zcr_hz(sounds_dir / 'viewer_move.wav')
    assert 0.28 <= vm_dur <= 0.32, vm_dur

    # About screen credits include 谷同光（Gemini 4）, and redundant explanatory blocks stay absent across screens.
    page.evaluate("Appearance.setPreset('classic', 'craft'); Appearance.setMode('light'); screen = 'settings'; settingsTab = 'about'; render();")
    assert page.locator('.about-caption').count() == 0
    assert page.locator('.about-page .setting-intro').count() == 0
    creators = page.locator('.about-creators').inner_text()
    for author in ['鲤愚', '橘皮糖（GPT-6 Astra）', '谷同光（Gemini 4）']:
        assert author in creators, creators
    page.screenshot(path=str(out / 'about-light.png'), full_page=True)
    for chk_screen, chk_tab in [('settings', 'appearance'), ('settings', 'performance'), ('statistics', None), ('review', None), ('trash', None)]:
        page.evaluate("""([s, t]) => {
          if (s === 'statistics') { openStatistics(); return; }
          screen = s; if (t) settingsTab = t;
          if (s === 'trash') { trashLoaded = true; trashPhotos = model.photos.slice(0, 6).map(p => ({...p, trashed: true})); }
          render();
        }""", [chk_screen, chk_tab])
        for cls in ['.statistics-note', '.darkroom-note', '.review-instructions', '.preset-intro', '#appearanceStatus', '.mount-switch-row', '.mount-note']:
            assert page.locator(cls).count() == 0, (chk_screen, chk_tab, cls)

    # Default classic theme (archival 35mm negative binder) + craft 4-ring zero-collision & AMOLED checks.
    for preset_name in ['', 'craft']:
        for width in [320, 390]:
            page.set_viewport_size({'width': width, 'height': 844})
            geom = page.evaluate("""([p]) => {
              if (p) Appearance.setPreset('classic', p); else Appearance.setDesign('classic', '');
              Appearance.setMode('light');
              screen = 'home'; mode = 'month'; render(); window.scrollTo(0, 0);
              const rings = [...document.querySelectorAll('.binder-rings i')].map(el => el.getBoundingClientRect());
              const heading = document.querySelector('.binder-sheet .home-intro h1').getBoundingClientRect();
              return {
                count: rings.length,
                maxRingRight: Math.max(...rings.map(r => r.right)),
                headingLeft: heading.left,
                overflowX: document.documentElement.scrollWidth > innerWidth
              };
            }""", [preset_name])
            assert geom['count'] == 4, (preset_name, width, geom)
            assert geom['maxRingRight'] < geom['headingLeft'], (preset_name, width, geom)
            assert not geom['overflowX'], (preset_name, width, geom)

    page.set_viewport_size({'width': 390, 'height': 844})
    for mode_name, s_name, file_name in [
        ('light', 'cover', 'classic-default-cover-light.png'),
        ('light', 'home', 'classic-default-home-light.png'),
        ('dark', 'home', 'classic-default-home-dark.png'),
        ('black', 'home', 'classic-default-home-black.png'),
        ('light', 'settings', 'classic-default-settings-light.png'),
        ('light', 'clean', 'classic-default-clean-light.png'),
    ]:
        page.evaluate("""([m, s]) => {
          Appearance.setDesign('classic', '');
          Appearance.setMode(m);
          if (s === 'clean') start('random');
          else if (s === 'settings') { screen = 'settings'; settingsTab = 'appearance'; render(); }
          else { screen = s; mode = 'month'; render(); }
          window.scrollTo(0, 0);
        }""", [mode_name, s_name])
        if mode_name == 'black' and s_name == 'home':
            assert page.evaluate("getComputedStyle(document.querySelector('.binder-sheet')).backgroundColor") == 'rgb(0, 0, 0)'
        page.screenshot(path=str(out / file_name))

    # Museum Modern (蓝灰档案室) preset verification: picker click, persistence, 3x3 layout, black #000, statusCap, hardware & screenshots.
    page.set_viewport_size({'width': 390, 'height': 844})
    page.evaluate("screen = 'settings'; settingsTab = 'appearance'; render();")
    modern_btn = page.locator('.preset-choice[data-value=museum][data-preset=modern]')
    modern_btn.click()
    expect(page.locator('html')).to_have_attribute('data-design', 'museum')
    expect(page.locator('html')).to_have_attribute('data-preset', 'modern')
    expect(modern_btn).to_have_attribute('aria-pressed', 'true')
    page.reload()
    expect(page.locator('html')).to_have_attribute('data-design', 'museum')
    expect(page.locator('html')).to_have_attribute('data-preset', 'modern')

    page.emulate_media(reduced_motion='reduce')
    for theme in ['light', 'dark', 'black']:
        for width in [320, 390, 412]:
            page.set_viewport_size({'width': width, 'height': 844})
            page.evaluate("t => { enterDemo(); Appearance.setPreset('museum', 'modern'); Appearance.setMode(t); }", theme)
            for s_name in ['cover', 'home', 'clean', 'settings', 'trash']:
                page.evaluate("""s => {
                  if (s === 'clean') start('random');
                  else { screen = s; if (s === 'settings') settingsTab = 'appearance'; render(); }
                  window.scrollTo(0, 0);
                }""", s_name)
                metrics = page.evaluate("""s => {
                  const doc = document.documentElement;
                  const top = document.querySelector('#app .top');
                  const imgs = Array.from(document.querySelectorAll('.drawer-window img, .slide-frame img, .thumb img'));
                  return {
                    overflow: doc.scrollWidth - window.innerWidth,
                    topInset: top ? getComputedStyle(top).boxShadow.includes('inset') : false,
                    badImg: imgs.some(i => getComputedStyle(i).filter !== 'none' || getComputedStyle(i).borderTopLeftRadius !== '0px' || getComputedStyle(i).transform !== 'none')
                  };
                }""", s_name)
                assert metrics['overflow'] <= 0.5, ('museum-modern', theme, width, s_name, metrics)
                assert not metrics['topInset'], ('museum-modern-top-inset', theme, width, s_name)
                assert not metrics['badImg'], ('museum-modern-img', theme, width, s_name)
                if width == 390:
                    if s_name == 'cover' and theme == 'light':
                        page.screenshot(path=str(out / 'museum-modern-cover-light.png'))
                    elif s_name == 'home':
                        page.screenshot(path=str(out / f'museum-modern-home-{theme}.png'))
                    elif s_name == 'clean' and theme == 'light':
                        page.screenshot(path=str(out / 'museum-modern-clean-light.png'))
                    elif s_name == 'settings' and theme == 'light':
                        page.screenshot(path=str(out / 'museum-modern-settings-light.png'))
                    elif s_name == 'trash' and theme == 'light':
                        page.screenshot(path=str(out / 'museum-modern-review-light.png'))
            if width == 390 and theme == 'black':
                black_ok = page.evaluate("""() => {
                  screen = 'home'; render();
                  const hOk = ['body', '#app', '.museum-home', '.museum-home>.top'].every(s => {
                    const el = document.querySelector(s);
                    return el && getComputedStyle(el).backgroundColor === 'rgb(0, 0, 0)' && getComputedStyle(el).boxShadow === 'none';
                  });
                  start('random');
                  const cOk = ['.clean', '.clean>.top', '.actions'].every(s => {
                    const el = document.querySelector(s);
                    return el && getComputedStyle(el).backgroundColor === 'rgb(0, 0, 0)' && getComputedStyle(el).boxShadow === 'none';
                  });
                  return hOk && cOk;
                }""")
                assert black_ok, ('museum-modern-black', width)

    page.emulate_media(reduced_motion='no-preference')
    page.set_viewport_size({'width': 390, 'height': 844})
    modern_light_caps = page.evaluate("""() => {
      Appearance.setPreset('museum', 'modern'); Appearance.setMode('light');
      document.documentElement.classList.add('native-edge'); onNativeInsets(32);
      const out = {};
      for (const s of ['home', 'clean']) {
        if (s === 'clean') start('random'); else { screen = 'home'; render(); }
        syncStatusSurface();
        const cap = document.getElementById('statusCap');
        const top = document.querySelector('#app .top');
        out[s] = { hidden: cap.hidden, bg: getComputedStyle(cap).backgroundColor, topShadow: top ? getComputedStyle(top).boxShadow : '' };
      }
      document.documentElement.classList.remove('native-edge'); onNativeInsets(0); syncStatusSurface();
      return out;
    }""")
    for s_name in ['home', 'clean']:
        assert not modern_light_caps[s_name]['hidden'] and modern_light_caps[s_name]['bg'] == 'rgb(241, 245, 248)', (s_name, modern_light_caps)
        assert 'inset' not in modern_light_caps[s_name]['topShadow'], (s_name, modern_light_caps)

    modern_dark_cap = page.evaluate("""() => {
      Appearance.setPreset('museum', 'modern'); Appearance.setMode('dark');
      screen = 'home'; render();
      return getComputedStyle(document.querySelector('#app').firstElementChild).getPropertyValue('--status-cap').trim();
    }""")
    assert modern_dark_cap == '#18222b', modern_dark_cap

    modern_mech = page.evaluate("""() => {
      Appearance.setPreset('museum', 'modern'); Appearance.setMode('light'); start('random');
      const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
      const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));
      const v = document.querySelector('.craft-museum-vernier');
      const img = document.querySelector('.slide-frame:not([aria-hidden]) img');
      const btn = document.querySelector('.clean .action.keep');
      const cap = btn.querySelector('.action-circle');
      const b0 = btn.getBoundingClientRect();
      btn.classList.add('is-pressed');
      const b1 = btn.getBoundingClientRect();
      const capTransform = getComputedStyle(cap).transform;
      btn.classList.remove('is-pressed');
      return {
        vRect: box(v),
        vPe: getComputedStyle(v).pointerEvents,
        imgOverlap: overlap(box(v), box(img)),
        btnShift: Math.max(Math.abs(b1.x - b0.x), Math.abs(b1.y - b0.y), Math.abs(b1.width - b0.width), Math.abs(b1.height - b0.height)),
        capTransform
      };
    }""")
    assert modern_mech['vRect']['w'] > 0 and modern_mech['vRect']['h'] > 0 and modern_mech['vPe'] == 'none' and modern_mech['imgOverlap'] < 0.01, modern_mech
    assert modern_mech['btnShift'] < 0.1 and modern_mech['capTransform'] != 'none', modern_mech

    page.evaluate("Appearance.setPreset('museum', 'modern'); Appearance.setMode('light'); screen = 'cover'; render();")
    page.mouse.move(195, 700)
    page.mouse.down()
    page.mouse.move(195, 480, steps=8)
    page.mouse.up()
    page.wait_for_timeout(520)
    assert page.evaluate("screen") == 'home'

    assert not errors, errors
    (out / 'results.json').write_text(json.dumps({'layouts': results, 'errors': errors}, indent=2), encoding='utf-8')
    browser.close()

print('PASS: all 4 built-in skeuomorphic presets x 3 palettes x 3 widths verified with photo & SlideMounts integrity.')
