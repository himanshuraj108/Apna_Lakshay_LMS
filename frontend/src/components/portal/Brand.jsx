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
            <img src="/app-icon-192.png" width="44" height="44" alt="" />
            Apna Lakshay
        </span>
    );
}
