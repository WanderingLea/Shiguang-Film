"""Original physically-modeled material Foley across three distinct rooms/instruments.
Classic: hand-bound leather folio, brass rings, wooden light table (warm, damped lows).
Museum: archival cardstock index cards, walnut catalog drawers, brass pulls (fibrous paper + hollow wood).
Viewer: anodized aluminum slide instrument, micro-switches, spring detents (crisp impulses + metal slide).
Deterministic synthesis with zero third-party sample dependencies."""
from pathlib import Path
import math, random, struct, wave, json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'app/src/main/assets/sounds'
RATE = 24000
CUES = {'press': .105, 'tab': .145, 'open': .36, 'close': .24, 'transport': .36,
        'keep': .20, 'delete': .22, 'move': .28, 'undo': .29, 'toggle': .13,
        'select': .13, 'deselect': .15, 'selectAll': .26, 'clear': .24,
        'search': .23, 'create': .35, 'rename': .26, 'pin': .19, 'unpin': .21,
        'refresh': .29, 'confirm': .25, 'restore': .34, 'zoomIn': .25,
        'zoomOut': .23, 'details': .30, 'share': .31, 'edit': .27,
        'slider': .10, 'boundary': .14, 'shuffle': .38}


def _biquad_bp(fc, q):
    w0 = 2 * math.pi * fc / RATE
    alpha = math.sin(w0) / (2 * q)
    b0, b1, b2 = alpha, 0.0, -alpha
    a0, a1, a2 = 1 + alpha, -2 * math.cos(w0), 1 - alpha
    return b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0


def _biquad_lp(fc, q=0.707):
    w0 = 2 * math.pi * fc / RATE
    c = math.cos(w0)
    alpha = math.sin(w0) / (2 * q)
    b0, b1, b2 = (1 - c) / 2, 1 - c, (1 - c) / 2
    a0, a1, a2 = 1 + alpha, -2 * c, 1 - alpha
    return b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0


def _biquad_hp(fc, q=0.707):
    w0 = 2 * math.pi * fc / RATE
    c = math.cos(w0)
    alpha = math.sin(w0) / (2 * q)
    b0, b1, b2 = (1 + c) / 2, -(1 + c), (1 + c) / 2
    a0, a1, a2 = 1 + alpha, -2 * c, 1 - alpha
    return b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0


def _filter_noise(rng, n, coeffs):
    b0, b1, b2, a1, a2 = coeffs
    x1 = x2 = y1 = y2 = 0.0
    out = [0.0] * n
    for i in range(n):
        x0 = rng.uniform(-1.0, 1.0)
        y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, x0, y1, y0
        out[i] = y0
    return out


def synth(theme, cue):
    if theme == 'viewer' and cue == 'transport':
        duration = .52
    elif theme == 'viewer' and cue == 'move':
        duration = .30
    else:
        duration = CUES[cue]
    rng = random.Random('shiguang-foley-3/' + theme + '/' + cue)
    total = round(RATE * duration)
    samples = [0.0] * total

    def add(at, buf, gain=1.0):
        start = round(at * RATE)
        end = min(total, start + len(buf))
        for i in range(max(0, start), end):
            samples[i] += buf[i - start] * gain

    # --- Theme 1: Classic (Hand-bound leather, warm brass hardware, oiled wood) ---
    def leather_thud(at, strength=1.0, f_hi=155.0, f_lo=72.0, decay=.032, atk=.0085):
        n = min(total - round(at * RATE), round(RATE * max(.055, decay * 4.5)))
        if n <= 0:
            return
        noise = _filter_noise(rng, n, _biquad_lp(520.0, 0.85))
        phase = 0.0
        buf = [0.0] * n
        for i in range(n):
            t = i / RATE
            f = f_lo + (f_hi - f_lo) * math.exp(-t / .012)
            phase += 2 * math.pi * f / RATE
            env = (1 - math.exp(-t / atk)) * math.exp(-t / decay)
            n_env = (1 - math.exp(-t / (atk * .7))) * math.exp(-t / (decay * .65))
            buf[i] = (0.72 * math.sin(phase) + 0.22 * math.sin(phase * 1.98) + 0.55 * noise[i] * n_env / max(env, 1e-4) * env) * env
        add(at, buf, strength)

    def brass_clasp(at, strength=1.0, pitch=1.0, decay=.028):
        n = min(total - round(at * RATE), round(RATE * max(.05, decay * 4.5)))
        if n <= 0:
            return
        noise = _filter_noise(rng, n, _biquad_bp(1450.0 * pitch, 2.0))
        buf = [0.0] * n
        f1, f2, f3 = 520.0 * pitch, 1180.0 * pitch, 2120.0 * pitch
        for i in range(n):
            t = i / RATE
            atk = 1 - math.exp(-t / .0045)
            tone = (0.50 * math.sin(2 * math.pi * f1 * t) * math.exp(-t / decay)
                    + 0.26 * math.sin(2 * math.pi * f2 * t) * math.exp(-t / (decay * .72))
                    + 0.10 * math.sin(2 * math.pi * f3 * t) * math.exp(-t / (decay * .45)))
            buf[i] = atk * (tone + 0.45 * noise[i] * math.exp(-t / .014))
        add(at, buf, strength)

    def folio_rub(at, length, strength=1.0, grain=1.0):
        n = min(total - round(at * RATE), round(RATE * length))
        if n <= 0:
            return
        low_n = _filter_noise(rng, n, _biquad_bp(620.0, 0.9))
        warm_n = _filter_noise(rng, n, _biquad_bp(1380.0, 1.2))
        buf = [0.0] * n
        for i in range(n):
            t = i / RATE
            u = t / max(length, 1e-4)
            env = (max(0.0, math.sin(math.pi * u)) ** 1.25) * (0.76 + 0.16 * math.sin(t * 95 * grain) + 0.08 * math.sin(t * 230))
            buf[i] = env * (0.72 * low_n[i] + 0.34 * warm_n[i])
        add(at, buf, strength)

    # --- Theme 2: Museum (Archival cardstock, walnut catalog drawers, rubber stamp & brass pull) ---
    def walnut_box(at, strength=1.0, pitch=1.0, decay=.034):
        n = min(total - round(at * RATE), round(RATE * max(.06, decay * 4.5)))
        if n <= 0:
            return
        wood_n = _filter_noise(rng, n, _biquad_bp(880.0 * pitch, 1.3))
        buf = [0.0] * n
        f1, f2, f3 = 235.0 * pitch, 392.0 * pitch, 645.0 * pitch
        for i in range(n):
            t = i / RATE
            atk = 1 - math.exp(-t / .005)
            body = (0.55 * math.sin(2 * math.pi * f1 * t) * math.exp(-t / decay)
                    + 0.32 * math.sin(2 * math.pi * f2 * t) * math.exp(-t / (decay * .78))
                    + 0.16 * math.sin(2 * math.pi * f3 * t) * math.exp(-t / (decay * .52)))
            buf[i] = atk * (body + 0.50 * wood_n[i] * math.exp(-t / .018))
        add(at, buf, strength)

    def card_rustle(at, length, strength=1.0, brightness=1.0):
        n = min(total - round(at * RATE), round(RATE * length))
        if n <= 0:
            return
        mid = _filter_noise(rng, n, _biquad_bp(2450.0 * brightness, 1.1))
        crisp = _filter_noise(rng, n, _biquad_bp(4600.0 * brightness, 1.4))
        # Stochastic cardstock fiber crinkles
        crinkle = [0.0] * n
        pos = 0
        while pos < n:
            step = rng.randint(int(RATE * .003), int(RATE * .011))
            pos += step
            if pos >= n:
                break
            amp = rng.uniform(0.45, 1.0)
            span = min(n - pos, int(RATE * .006))
            for k in range(span):
                crinkle[pos + k] += amp * math.exp(-k / (RATE * .0016))
        buf = [0.0] * n
        for i in range(n):
            t = i / RATE
            u = t / max(length, 1e-4)
            env = (max(0.0, math.sin(math.pi * u)) ** 1.1) * (0.55 + 0.55 * crinkle[i])
            buf[i] = env * (0.62 * mid[i] + 0.52 * crisp[i])
        add(at, buf, strength)

    def card_snap(at, strength=1.0, pitch=1.0, decay=.020):
        n = min(total - round(at * RATE), round(RATE * max(.045, decay * 4.0)))
        if n <= 0:
            return
        paper = _filter_noise(rng, n, _biquad_bp(3100.0 * pitch, 1.5))
        buf = [0.0] * n
        for i in range(n):
            t = i / RATE
            atk = 1 - math.exp(-t / .0028)
            buf[i] = atk * (0.34 * math.sin(2 * math.pi * 340.0 * pitch * t) * math.exp(-t / decay)
                            + 0.85 * paper[i] * math.exp(-t / (decay * .65)))
        add(at, buf, strength)

    # --- Theme 3: Viewer (Anodized aluminum instrument, micro-switches, spring slide detent) ---
    def switch_click(at, strength=1.0, pitch=1.0, decay=.012, dual=False):
        n = min(total - round(at * RATE), round(RATE * max(.045, decay * 4.5 + (.025 if dual else 0))))
        if n <= 0:
            return
        hp = _filter_noise(rng, n, _biquad_hp(2800.0, 0.9))
        metal = _filter_noise(rng, n, _biquad_bp(4900.0 * pitch, 2.4))
        buf = [0.0] * n
        f1, f2, f3 = 860.0 * pitch, 2320.0 * pitch, 4580.0 * pitch

        def pulse(offset_s, amp, p_mult):
            s0 = round(offset_s * RATE)
            for i in range(s0, n):
                t = (i - s0) / RATE
                atk = 1 - math.exp(-t / .0014)
                click = (0.55 * hp[i] + 0.55 * metal[i]) * math.exp(-t / .0036)
                ring = (0.36 * math.sin(2 * math.pi * f1 * p_mult * t) * math.exp(-t / decay)
                        + 0.24 * math.sin(2 * math.pi * f2 * p_mult * t) * math.exp(-t / (decay * .72))
                        + 0.14 * math.sin(2 * math.pi * f3 * p_mult * t) * math.exp(-t / (decay * .48)))
                buf[i] += amp * atk * (click + ring)

        pulse(0.0, 1.0, 1.0)
        if dual:
            pulse(0.017, 0.58, 0.84)
        add(at, buf, strength)

    def aluminum_slide(at, length, strength=1.0, teeth=0):
        n = min(total - round(at * RATE), round(RATE * length))
        if n <= 0:
            return
        rail = _filter_noise(rng, n, _biquad_bp(3400.0, 1.4))
        air = _filter_noise(rng, n, _biquad_bp(5800.0, 1.8))
        buf = [0.0] * n
        for i in range(n):
            t = i / RATE
            u = t / max(length, 1e-4)
            env = max(0.0, math.sin(math.pi * u)) ** 1.15
            tick = 1.0
            if teeth > 0:
                tick += 0.35 * (max(0.0, math.sin(math.pi * teeth * u)) ** 6)
            buf[i] = env * tick * (0.64 * rail[i] + 0.36 * air[i])
        add(at, buf, strength)

    # --- Per-theme choreography across all 30 cues ---
    if theme == 'classic':
        if cue == 'press':
            leather_thud(.003, .85, 165, 84, .024, .0065); brass_clasp(.005, .24, 1.1, .016)
        elif cue == 'toggle':
            brass_clasp(.003, .65, 1.25, .020); leather_thud(.044, .75, 145, 70, .028, .007)
        elif cue == 'tab':
            folio_rub(.002, .082, .85, 1.1); leather_thud(.076, .62, 160, 82, .026)
        elif cue == 'open':
            brass_clasp(.004, .58, .92, .030); folio_rub(.038, .24, .95, .7); leather_thud(.275, .72, 130, 62, .040)
        elif cue == 'close':
            folio_rub(.004, .105, .80); leather_thud(.108, .95, 125, 58, .042); brass_clasp(.122, .35, .82, .026)
        elif cue == 'transport':
            leather_thud(.003, .55, 165, 86, .020, .006); folio_rub(.035, .225, .95, .95); leather_thud(.262, .82, 138, 66, .036)
        elif cue == 'keep':
            folio_rub(.002, .048, .50); leather_thud(.042, .88, 150, 74, .030); brass_clasp(.082, .36, 1.18, .020)
        elif cue == 'delete':
            folio_rub(.002, .10, .82, .85); leather_thud(.10, .92, 118, 54, .042)
        elif cue == 'move':
            folio_rub(.003, .175, .92, .85); leather_thud(.178, .85, 135, 65, .038); brass_clasp(.200, .28, .95, .024)
        elif cue == 'undo':
            leather_thud(.003, .52, 150, 78, .022); folio_rub(.028, .165, .85, 1.25); brass_clasp(.195, .48, 1.15, .024)
        elif cue == 'select':
            leather_thud(.005, .76, 165, 84, .026); folio_rub(.028, .055, .36)
        elif cue == 'deselect':
            folio_rub(.003, .062, .52); leather_thud(.068, .66, 130, 66, .028)
        elif cue == 'selectAll':
            for n in range(3):
                leather_thud(.008 + n * .054, .65 - n * .06, 142 + n * 14, 72 + n * 6, .024)
            folio_rub(.025, .155, .48)
        elif cue == 'clear':
            folio_rub(.004, .15, .82, .65); leather_thud(.162, .62, 128, 64, .030)
        elif cue == 'search':
            folio_rub(.004, .115, .75, .75); leather_thud(.122, .65, 148, 76, .032)
        elif cue == 'create':
            folio_rub(.005, .20, .75, .7); brass_clasp(.058, .40, .95, .026); leather_thud(.218, .90, 132, 60, .044)
        elif cue == 'rename':
            folio_rub(.003, .095, .58, 1.15); folio_rub(.115, .058, .55, .85); leather_thud(.178, .58, 155, 78, .026)
        elif cue == 'pin':
            brass_clasp(.005, .72, 1.12, .022); leather_thud(.055, .70, 135, 68, .034)
        elif cue == 'unpin':
            brass_clasp(.005, .46, .84, .020); folio_rub(.036, .095, .55); leather_thud(.124, .52, 162, 84, .024)
        elif cue == 'refresh':
            folio_rub(.004, .155, .80, 1.3); brass_clasp(.084, .42, 1.05, .024); leather_thud(.175, .72, 142, 70, .032)
        elif cue == 'confirm':
            leather_thud(.006, .85, 135, 62, .040); brass_clasp(.095, .64, 1.08, .034)
        elif cue == 'restore':
            folio_rub(.003, .19, .72, .8); leather_thud(.20, .82, 150, 74, .036); brass_clasp(.22, .38, 1.15, .026)
        elif cue == 'zoomIn':
            folio_rub(.006, .155, .68, .65); leather_thud(.165, .62, 156, 80, .028)
        elif cue == 'zoomOut':
            leather_thud(.006, .60, 142, 72, .026); folio_rub(.034, .138, .65, .5)
        elif cue == 'details':
            leather_thud(.006, .55, 138, 68, .028); folio_rub(.032, .165, .74, .85); brass_clasp(.202, .45, 1.04, .024)
        elif cue == 'share':
            folio_rub(.005, .148, .65, .6); leather_thud(.16, .68, 150, 74, .028); brass_clasp(.20, .42, 1.16, .026)
        elif cue == 'edit':
            brass_clasp(.004, .48, 1.0, .022); folio_rub(.042, .128, .68, 1.45); leather_thud(.180, .55, 158, 82, .024)
        elif cue == 'slider':
            leather_thud(.005, .74, 155, 80, .024, .006)
        elif cue == 'boundary':
            leather_thud(.005, .86, 112, 52, .042, .009)
        elif cue == 'shuffle':
            for n in range(3):
                folio_rub(.005 + n * .085, .08, .66, .8 + n * .15)
            leather_thud(.272, .75, 142, 70, .034)

    elif theme == 'museum':
        if cue == 'press':
            card_snap(.003, .78, 1.15, .016); walnut_box(.028, .42, 1.1, .020)
        elif cue == 'toggle':
            card_snap(.003, .72, 1.28, .015); walnut_box(.044, .68, .92, .028)
        elif cue == 'tab':
            card_rustle(.002, .085, .95, 1.08); card_snap(.082, .62, 1.18, .018)
        elif cue == 'open':
            walnut_box(.004, .78, .86, .036); card_rustle(.040, .235, .88, .92); walnut_box(.272, .62, .96, .032)
        elif cue == 'close':
            card_rustle(.004, .105, .80, .88); walnut_box(.108, .96, .82, .040)
        elif cue == 'transport':
            card_snap(.003, .62, 1.2, .016); card_rustle(.034, .225, .95, 1.02); walnut_box(.262, .74, .95, .030)
        elif cue == 'keep':
            card_rustle(.002, .050, .58, 1.05); walnut_box(.044, .88, .90, .028); card_snap(.084, .45, 1.25, .016)
        elif cue == 'delete':
            card_rustle(.002, .102, .88, .92); walnut_box(.102, .86, .74, .038)
        elif cue == 'move':
            card_rustle(.003, .165, .95, 1.04); walnut_box(.172, .85, .86, .036); card_snap(.195, .42, 1.08, .020)
        elif cue == 'undo':
            card_snap(.003, .56, .95, .018); card_rustle(.026, .168, .88, 1.15); card_snap(.196, .68, 1.22, .020)
        elif cue == 'select':
            card_snap(.004, .76, 1.05, .020); card_rustle(.026, .055, .44, 1.05)
        elif cue == 'deselect':
            card_rustle(.003, .062, .62, .94); card_snap(.068, .58, .86, .022)
        elif cue == 'selectAll':
            for n in range(3):
                card_snap(.008 + n * .054, .64 - n * .06, .94 + n * .12, .018)
            card_rustle(.024, .165, .58, 1.06)
        elif cue == 'clear':
            card_rustle(.004, .152, .88, .90); walnut_box(.162, .60, .86, .028)
        elif cue == 'search':
            card_rustle(.004, .118, .85, 1.02); walnut_box(.122, .62, .98, .030)
        elif cue == 'create':
            card_rustle(.005, .195, .78, .96); card_snap(.058, .48, 1.05, .022); walnut_box(.218, .90, .82, .042)
        elif cue == 'rename':
            card_rustle(.003, .095, .72, 1.12); card_rustle(.115, .055, .64, .98); card_snap(.176, .58, 1.08, .018)
        elif cue == 'pin':
            card_snap(.004, .74, 1.20, .018); walnut_box(.054, .68, .88, .030)
        elif cue == 'unpin':
            card_snap(.004, .56, .88, .018); card_rustle(.034, .098, .66, 1.0); card_snap(.125, .48, 1.18, .018)
        elif cue == 'refresh':
            card_rustle(.004, .158, .88, 1.12); card_snap(.084, .52, 1.14, .020); walnut_box(.176, .68, .92, .030)
        elif cue == 'confirm':
            walnut_box(.006, .84, .82, .038); card_snap(.096, .66, 1.10, .026)
        elif cue == 'restore':
            card_rustle(.003, .192, .82, .98); walnut_box(.202, .78, .94, .034); card_rustle(.226, .055, .42, 1.08)
        elif cue == 'zoomIn':
            card_rustle(.006, .155, .76, 1.06); card_snap(.165, .56, 1.12, .022)
        elif cue == 'zoomOut':
            card_snap(.006, .58, .96, .020); card_rustle(.034, .138, .74, .90)
        elif cue == 'details':
            walnut_box(.006, .55, .90, .026); card_rustle(.030, .165, .82, 1.04); card_snap(.204, .58, 1.14, .020)
        elif cue == 'share':
            card_rustle(.005, .148, .74, 1.02); walnut_box(.162, .64, .96, .028); card_snap(.202, .48, 1.20, .020)
        elif cue == 'edit':
            card_snap(.004, .58, 1.05, .018); card_rustle(.040, .128, .78, 1.18); card_snap(.180, .50, 1.24, .018)
        elif cue == 'slider':
            card_snap(.005, .74, 1.04, .018)
        elif cue == 'boundary':
            walnut_box(.005, .85, .72, .036)
        elif cue == 'shuffle':
            for n in range(3):
                card_rustle(.005 + n * .085, .080, .78, .95 + n * .10)
            walnut_box(.272, .70, .92, .032)

    else:  # viewer: anodized aluminum, mechanical micro-switches, spring slide shuttle
        if cue == 'press':
            switch_click(.003, .92, 1.12, .011, dual=True)
        elif cue == 'toggle':
            switch_click(.003, .95, 1.32, .012, dual=False); switch_click(.046, .76, .86, .016, dual=False)
        elif cue == 'tab':
            aluminum_slide(.002, .076, .72, teeth=3); switch_click(.078, .82, 1.24, .011, dual=False)
        elif cue == 'open':
            switch_click(.003, .82, 1.28, .014, dual=True); aluminum_slide(.042, .23, .82, teeth=6); switch_click(.278, .72, .94, .018, dual=False)
        elif cue == 'close':
            aluminum_slide(.004, .105, .75, teeth=3); switch_click(.112, .95, .78, .020, dual=True)
        elif cue == 'transport':
            # 520ms 3-stage choreography synced 1:1 with advanceFilm() (0-14% release, 14-80% slide, 80-100% detent)
            switch_click(.003, .88, 1.36, .011, dual=False)
            aluminum_slide(.073, .335, .90, teeth=7)
            switch_click(.414, .92, .92, .016, dual=False)
            switch_click(.434, .54, 1.72, .014, dual=False)
        elif cue == 'keep':
            aluminum_slide(.002, .042, .45, teeth=2); switch_click(.044, .94, 1.04, .015, dual=True)
        elif cue == 'delete':
            aluminum_slide(.002, .098, .75, teeth=3); switch_click(.102, .92, .72, .020, dual=False)
        elif cue == 'move':
            # 300ms synced 1:1 with feedback-box-lid (lid lift @ 4ms, slide drop @ 42-212ms, lid latch @ 224ms)
            switch_click(.004, .76, 1.32, .011, dual=False)
            aluminum_slide(.042, .172, .84, teeth=4)
            switch_click(.222, .90, .86, .016, dual=True)
        elif cue == 'undo':
            switch_click(.003, .68, .96, .012, dual=False); aluminum_slide(.028, .162, .80, teeth=5); switch_click(.196, .84, 1.28, .014, dual=False)
        elif cue == 'select':
            switch_click(.004, .82, 1.15, .012, dual=False); aluminum_slide(.028, .048, .35)
        elif cue == 'deselect':
            aluminum_slide(.003, .062, .52, teeth=2); switch_click(.068, .72, .84, .014, dual=False)
        elif cue == 'selectAll':
            for n in range(3):
                switch_click(.008 + n * .054, .76 - n * .07, .96 + n * .14, .012, dual=False)
            aluminum_slide(.025, .155, .45, teeth=4)
        elif cue == 'clear':
            aluminum_slide(.004, .150, .80, teeth=4); switch_click(.162, .72, .82, .016, dual=False)
        elif cue == 'search':
            aluminum_slide(.004, .115, .74, teeth=3); switch_click(.122, .76, 1.08, .014, dual=False)
        elif cue == 'create':
            aluminum_slide(.005, .198, .74, teeth=5); switch_click(.055, .64, 1.16, .014, dual=False); switch_click(.220, .92, .82, .020, dual=True)
        elif cue == 'rename':
            aluminum_slide(.003, .095, .60, teeth=3); aluminum_slide(.116, .054, .56, teeth=2); switch_click(.178, .74, 1.18, .013, dual=False)
        elif cue == 'pin':
            switch_click(.004, .88, 1.24, .012, dual=False); switch_click(.054, .76, .84, .018, dual=False)
        elif cue == 'unpin':
            switch_click(.004, .68, .86, .012, dual=False); aluminum_slide(.034, .096, .58, teeth=3); switch_click(.125, .62, 1.28, .012, dual=False)
        elif cue == 'refresh':
            aluminum_slide(.004, .156, .80, teeth=6); switch_click(.084, .62, 1.18, .012, dual=False); switch_click(.176, .82, .92, .016, dual=False)
        elif cue == 'confirm':
            switch_click(.006, .88, .86, .020, dual=False); switch_click(.096, .80, 1.26, .016, dual=True)
        elif cue == 'restore':
            aluminum_slide(.003, .192, .74, teeth=5); switch_click(.202, .86, 1.06, .018, dual=False); aluminum_slide(.232, .052, .38)
        elif cue == 'zoomIn':
            aluminum_slide(.006, .155, .74, teeth=6); switch_click(.166, .72, 1.20, .014, dual=False)
        elif cue == 'zoomOut':
            switch_click(.006, .72, .96, .014, dual=False); aluminum_slide(.034, .138, .72, teeth=5)
        elif cue == 'details':
            switch_click(.006, .68, .92, .014, dual=False); aluminum_slide(.032, .165, .74, teeth=4); switch_click(.204, .74, 1.24, .014, dual=False)
        elif cue == 'share':
            aluminum_slide(.005, .148, .68, teeth=4); switch_click(.162, .78, 1.06, .014, dual=False); switch_click(.202, .62, 1.34, .014, dual=False)
        elif cue == 'edit':
            switch_click(.004, .72, 1.12, .012, dual=False); aluminum_slide(.042, .128, .72, teeth=5); switch_click(.182, .66, 1.32, .012, dual=False)
        elif cue == 'slider':
            switch_click(.005, .82, 1.10, .011, dual=False)
        elif cue == 'boundary':
            switch_click(.005, .86, .66, .022, dual=False)
        elif cue == 'shuffle':
            for n in range(3):
                aluminum_slide(.005 + n * .084, .078, .68, teeth=3 + n)
            switch_click(.272, .84, 1.04, .016, dual=True)

    # Consistent headroom, soft zero endpoints, guaranteed audible RMS (>500 int16) and safe peak (<20000).
    peak = max((abs(x) for x in samples), default=1.0) or 1.0
    base_peak = 0.36 if theme == 'classic' else 0.43
    target_peak = (base_peak * 0.78) if cue in {'slider', 'boundary', 'search', 'select', 'deselect'} else base_peak
    gain = target_peak / peak
    for i in range(total):
        edge = min(1.0, i / (RATE * .0025), (total - 1 - i) / (RATE * .016))
        samples[i] *= gain * max(0.0, edge)
    # Soft-compress slightly only if RMS is below comfortable floor so thin transients stay rich & pass checks.
    rms = math.sqrt(sum(x * x for x in samples) / max(1, total))
    if rms < 0.035:
        boost = min(2.6, 0.042 / max(rms, 1e-6))
        for i in range(total):
            samples[i] = math.tanh(samples[i] * boost * 1.4) * target_peak
    samples[0] = 0.0
    samples[-1] = 0.0
    return samples


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    report = []
    for theme in ['classic', 'museum', 'viewer']:
        for cue in CUES:
            samples = synth(theme, cue)
            name = f'{theme}_{cue}'
            pcm = [max(-32767, min(32767, round(x * 32767))) for x in samples]
            pcm[0] = 0
            pcm[-1] = 0
            with wave.open(str(OUT / (name + '.wav')), 'wb') as f:
                f.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
                f.writeframes(struct.pack('<' + 'h' * len(pcm), *pcm))
            rms = math.sqrt(sum(v * v for v in pcm) / len(pcm))
            pk = max(abs(v) for v in pcm)
            report.append({'id': name, 'seconds': round(len(pcm) / RATE, 4),
                           'peakInt16': pk, 'rmsInt16': round(rms, 1),
                           'peakDb': round(20 * math.log10(max(pk, 1) / 32767), 2),
                           'rmsDb': round(20 * math.log10(max(rms, 1) / 32767), 2)})
    report_path = ROOT / 'app/build/interaction-sounds.json'
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(f'Generated {len(report)} physically-modeled WAV files; {sum(p.stat().st_size for p in OUT.glob("*.wav")):,} bytes.')


if __name__ == '__main__':
    main()
