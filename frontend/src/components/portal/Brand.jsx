import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/dm-sans/latin-800.css';
import '@fontsource/dm-sans/latin-900.css';
import './brand.css';

export default function Brand() {
    return (
        <span className="al-brand">
            <svg viewBox="0 0 56 40" fill="currentColor" aria-hidden="true">
                <path d="M1 16 18 2l10 8 10-8 17 14v20q-17-5-27 2Q18 31 1 36Z" />
                <path d="M5 18 18 7l10 8L38 7l13 11q-15-4-23 5-8-9-23-5" fill="white" />
            </svg>
            Apna Lakshay
        </span>
    );
}
