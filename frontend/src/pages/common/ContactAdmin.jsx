import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Clock3, Headset, Mail, MapPin, Navigation, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LibraryPage from '../../components/public/LibraryPage';
import './contact.css';

const mapEmbed = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2977.556561511588!2d85.51155217449308!3d26.60061867343488!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39ecf10029354d93%3A0x8b4252d4f2a1305!2sApna%20Lakshya%20Library!5e1!3m2!1sen!2sin!4v1789836157315!5m2!1sen!2sin';
const mapsLink = 'https://maps.google.com/?q=Apna+Lakshya+Library+Sitamarhi';

const directions = 'https://www.google.com/maps/dir/?api=1&destination=Apna+Lakshya+Library%2C+Basbariya+Chawk%2C+Sitamarhi%2C+Bihar+843302';

function OfficeHours() {
    return (
        <section className="lib-hours">
            <h2><Clock3 />Office hours</h2>
            <dl>
                <div><dt>Monday – Saturday</dt><dd>8:00 AM – 8:00 PM</dd></div>
                <div><dt>Sunday</dt><dd>10:00 AM – 4:00 PM</dd></div>
            </dl>
        </section>
    );
}

function Visit({ map }) {
    return (
        <div className="ws-panel lib-visit">
            <section>
                <h2><MapPin />Apna Lakshay Library</h2>
                <address>Basbariya Chawk Near Nahar<br />Sitamarhi, Bihar – 843302</address>
                {map ? (
                    <a className="al-button al-dark" target="_blank" rel="noopener noreferrer" href={directions}>
                        <Navigation />Get directions<ArrowUpRight />
                    </a>
                ) : <Link className="al-button al-dark" to="/location">View library map<ArrowRight /></Link>}
            </section>
            <OfficeHours />
            {map && <Link className="lib-link" to="/contact"><Phone />Contact the office <ArrowRight /></Link>}
        </div>
    );
}

function LibraryMap() {
    const [loaded, setLoaded] = useState(false);
    const [slow, setSlow] = useState(false);
    useEffect(() => {
        if (loaded) return;
        const timer = setTimeout(() => setSlow(true), 8500);
        return () => clearTimeout(timer);
    }, [loaded]);
    return (
        <div className="ws-panel lib-location">
            <div className="lib-embed">
                {!loaded && <div role="status" className="lib-map-loading">
                    <MapPin />{slow ? 'The map is taking longer than usual. Try the Google Maps link below.' : 'Loading library map…'}
                </div>}
                <iframe src={mapEmbed} title="Apna Lakshay Library location in Sitamarhi" allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setLoaded(true)} />
            </div>
            <div>
                <span><MapPin />Sitamarhi, Bihar</span>
                <a href={mapsLink} target="_blank" rel="noopener noreferrer" className="lib-link">
                    Open in Maps <ArrowUpRight />
                </a>
            </div>
        </div>
    );
}

function GetInTouch() {
    const { user } = useAuth();
    return (
        <section className="ws-panel lib-channels">
            <h2>Get in touch</h2>
            <div className="lib-channel">
                <span><Phone /></span>
                <div>
                    <h3>Call the office</h3>
                    <a href="tel:+919798908881">+91 97989 08881 <ArrowUpRight /></a>
                    <a href="tel:+916205772574">+91 62057 72574 <ArrowUpRight /></a>
                </div>
            </div>
            <div className="lib-channel">
                <span><Mail /></span>
                <div>
                    <h3>Email</h3>
                    <a href="mailto:apnalakshaylms@gmail.com">apnalakshaylms@gmail.com <ArrowUpRight /></a>
                </div>
            </div>
            <div className="lib-channel">
                <span><Headset /></span>
                <div>
                    <h3>Student support</h3>
                    <p>Outside office hours, send a request through Help &amp; support in your dashboard.</p>
                    {(!user || user.role === 'student') && (
                        <Link className="lib-link" to={user ? '/student?view=support' : '/login'}>
                            {user ? 'Open Help & support' : 'Log in for support'}<ArrowRight />
                        </Link>
                    )}
                </div>
            </div>
        </section>
    );
}

export default function ContactAdmin({ map = false }) {
    const title = map ? 'Library map' : 'Contact the library';
    return (
        <LibraryPage title={title}>
            <div className="lib-intro">
                <h1>{title}</h1>
                <p>{map ? 'Find Apna Lakshay Library in Sitamarhi.' : 'Ask the office about membership, seats or fees.'}</p>
            </div>
            <div className="lib-contact">
                {map ? <LibraryMap /> : <GetInTouch />}
                <Visit map={map} />
            </div>
        </LibraryPage>
    );
}
