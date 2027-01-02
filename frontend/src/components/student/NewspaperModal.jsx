import { useState } from 'react';
import { ExternalLink, Newspaper } from 'lucide-react';
import { Language, StudentDialog } from '../portal/StudentDialog';

const papers = {
    en: [
        ['Times of India', 'https://epaper.indiatimes.com'],
        ['Hindustan Times', 'https://epaper.hindustantimes.com'],
        ['The Hindu', 'https://epaper.thehindu.com'],
        ['Indian Express', 'https://epaper.indianexpress.com'],
    ],
    hi: [
        ['दैनिक भास्कर', 'https://www.bhaskar.com/epaper'],
        ['हिन्दुस्तान', 'https://epaper.livehindustan.com'],
        ['दैनिक जागरण', 'https://epaper.jagran.com'],
        ['अमर उजाला', 'https://epaper.amarujala.com'],
    ],
};

export default function NewspaperModal({ onClose }) {
    const [lang, setLang] = useState('en');
    return <StudentDialog title="Daily newspapers" icon={Newspaper} onClose={onClose}
        description="Each paper opens on the publisher’s website.">
        <Language value={lang} onChange={setLang} />
        <div lang={lang}>{papers[lang].map(([name, url]) =>
            <a className="sd-line font-bold" key={url} href={url} target="_blank" rel="noopener noreferrer">
                {name}<ExternalLink aria-hidden="true" />
            </a>)}</div>
    </StudentDialog>;
}
