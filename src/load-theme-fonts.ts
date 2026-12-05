import { continueRender, delayRender } from 'remotion';

/**
 * theme.ts memakai "Inter" dan "JetBrains Mono", tetapi sebelumnya tidak ada kode
 * yang memuat keduanya. Akibatnya hasil render bergantung pada font yang kebetulan
 * terpasang di komputer (Inter jatuh ke Segoe UI/Roboto, JetBrains Mono jatuh ke
 * monospace bawaan sistem).
 *
 * Helper ini memuat keduanya dari Google Fonts dan menahan render sampai selesai.
 * Jika offline / gagal, render tetap lanjut memakai font cadangan (tidak crash).
 */
const FONT_CSS_URL =
    'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Bodoni+Moda:ital,opsz,wght@0,6..96,600;0,6..96,700;1,6..96,600&family=Caveat:wght@600;700&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700&family=DM+Sans:ital,opsz,wght@0,9..40,600;0,9..40,700;0,9..40,800;1,9..40,600&family=DM+Serif+Display:ital@0;1&family=Dancing+Script:wght@600;700&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Instrument+Serif:ital@0;1&family=Inter:wght@500;600;700;800;900&family=JetBrains+Mono:wght@700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=block';

let started = false;

export const loadThemeFonts = (): void => {
    if (started || typeof document === 'undefined') return;
    started = true;

    const handle = delayRender('Memuat font Inter, JetBrains Mono, dan font Hook Video Bingkai', {
        timeoutInMilliseconds: 25000,
    });

    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        continueRender(handle);
    };

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_CSS_URL;
    link.crossOrigin = 'anonymous';

    link.onload = () => {
        Promise.all([
            document.fonts.load('500 40px Inter'),
            document.fonts.load('700 40px Inter'),
            document.fonts.load('800 40px Inter'),
            document.fonts.load('900 40px Inter'),
            document.fonts.load('800 24px "JetBrains Mono"'),
            document.fonts.load('600 48px "Cormorant Garamond"'),
            document.fonts.load('italic 400 48px "Instrument Serif"'),
            document.fonts.load('600 48px "Bodoni Moda"'),
            document.fonts.load('400 48px "DM Serif Display"'),
            document.fonts.load('600 48px "Fraunces"'),
            document.fonts.load('700 48px "Caveat"'),
            document.fonts.load('700 48px "Dancing Script"'),
            document.fonts.load('700 48px "Plus Jakarta Sans"'),
            document.fonts.load('800 48px "Plus Jakarta Sans"'),
            document.fonts.load('700 32px "DM Sans"'),
            document.fonts.load('400 48px "Bebas Neue"'),
        ])
            .then(finish, finish);
    };
    link.onerror = finish;

    document.head.appendChild(link);
};
