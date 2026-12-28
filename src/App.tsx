import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { motion, MotionConfig, useScroll, useTransform, type MotionValue } from 'motion/react';
import { company, outlook, regions, services } from './content';
import ContactSheet from './components/ContactSheet';
import Guilloche from './components/Guilloche';
import Mark from './components/Mark';
import Voyage from './components/Voyage';

const navigation = [
  { id: 'expertise', label: 'Expertise' },
  { id: 'outlook', label: 'Outlook' },
  { id: 'about', label: 'Our people' },
];
const ease = [0.16, 1, 0.3, 1] as const;
// Word joiners keep “cross-border” on one line at display sizes.
const unbroken = (text: string) => text.replace('-', '\u2060-\u2060');
/** Turns *asterisks* in the copy into phrases that light up. */
const rich = (text: string) => text.split('*').map((part, i) => i % 2 ? <strong className="key" key={i}>{unbroken(part)}</strong> : part);
const mailto = (subject: string) => `mailto:${company.email}?subject=${encodeURIComponent(subject)}`;

/** Lights key phrases in reading order: pinned sections by how far they are scrolled, the rest as they rise into view. */
function useHighlights(reducedMotion: boolean) {
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>('.hero, .statement, .chapter, .region, .people, .contact')]
      .map(section => ({ section, keys: [...section.querySelectorAll<HTMLElement>('.key')] }));
    const light = () => sections.forEach(({ section, keys }) => {
      const box = section.getBoundingClientRect(), pinned = section.matches('.chapter, .statement'), travelled = -box.top / (box.height - innerHeight);
      keys.forEach((key, i) => {
        const lit = reducedMotion || (pinned ? travelled >= (section.matches('.statement') ? .55 : 0) + i / keys.length * (section.matches('.statement') ? .3 : .8) : key.getBoundingClientRect().top < innerHeight * .94);
        key.toggleAttribute('data-lit', lit);
      });
    });
    const first = requestAnimationFrame(light);
    window.addEventListener('scroll', light, { passive: true });
    window.addEventListener('resize', light);
    return () => { cancelAnimationFrame(first); window.removeEventListener('scroll', light); window.removeEventListener('resize', light); };
  }, [reducedMotion]);
}

function Brand() {
  return <a className="brand" href="#home" aria-label="Pravardha Advisors home"><Mark /><span className="brand-name">Pravardha<small>Advisors</small></span></a>;
}

function Header({ reducedMotion, contactOpen, onContact }: { reducedMotion: boolean; contactOpen: boolean; onContact: (trigger: HTMLElement) => void }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ hidden: false, top: true, tone: 'light', active: 'home' });
  const toggle = useRef<HTMLButtonElement>(null), header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); toggle.current?.focus(); } };
    const outside = (event: PointerEvent) => { if (!header.current?.contains(event.target as Node)) setOpen(false); };
    window.addEventListener('keydown', close);
    window.addEventListener('pointerdown', outside);
    return () => { window.removeEventListener('keydown', close); window.removeEventListener('pointerdown', outside); };
  }, [open]);

  // Reading down clears the header away; the first move back up returns it.
  useEffect(() => {
    let previous = window.scrollY, travel = 0, hidden = false;
    const scroll = () => {
      const y = window.scrollY, delta = y - previous;
      previous = y;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (travel > 40) hidden = true; else if (travel < -16) hidden = false;
      if (y < 80 || open || contactOpen || reducedMotion || header.current?.querySelector(':focus-visible')) hidden = false;
      let tone = 'light', active = 'home';
      document.querySelectorAll<HTMLElement>('[data-tone]').forEach(section => {
        const box = section.getBoundingClientRect();
        if (box.top <= 48 && box.bottom > 48) tone = section.dataset.tone!;
        if (section.id && box.top <= innerHeight * .45 && box.bottom > innerHeight * .45) active = section.id;
      });
      setState(old => old.hidden === hidden && old.top === y < 80 && old.tone === tone && old.active === active ? old : { hidden, top: y < 80, tone, active });
    };
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    return () => { window.removeEventListener('scroll', scroll); window.removeEventListener('resize', scroll); };
  }, [open, contactOpen, reducedMotion]);

  return <header ref={header} className="site-header" data-tone={state.tone} data-top={state.top} data-open={open} data-hidden={state.hidden} onFocusCapture={() => setState(old => ({ ...old, hidden: false }))}>
    <Brand />
    <nav className="desktop-nav" aria-label="Main navigation">
      {navigation.map(item => <a key={item.id} href={`#${item.id}`} aria-current={state.active === item.id ? 'location' : undefined}>{item.label}</a>)}
    </nav>
    <button type="button" className="header-contact" aria-haspopup="dialog" aria-controls="contact-sheet" onClick={event => onContact(event.currentTarget)}>Let’s talk</button>
    <button type="button" className="menu-toggle" ref={toggle} aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
    <nav id="mobile-navigation" className="mobile-nav" aria-label="Mobile navigation" hidden={!open}>
      {navigation.map(item => <a key={item.id} href={`#${item.id}`} onClick={() => setOpen(false)}>{item.label}</a>)}
      <button type="button" aria-haspopup="dialog" aria-controls="contact-sheet" onClick={() => { setOpen(false); onContact(toggle.current!); }}>Let’s talk</button>
    </nav>
  </header>;
}

function Hero({ reducedMotion }: { reducedMotion: boolean }) {
  return <section className="hero" id="home" data-shots="hero" data-tone="light" aria-labelledby="hero-title">
    <div className="hero-copy">
      <h1 id="hero-title">{company.hero.title.map((line, index) => <span className="hero-line" key={line}><motion.span initial={reducedMotion ? false : { y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1.3, delay: .25 + index * .12, ease }}>{line}{' '}</motion.span></span>)}</h1>
      <motion.div className="hero-lead" initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.1, delay: .8 }}>
        <p>{rich(company.hero.description)}</p>
        <a className="button" href="#expertise">Discover our expertise</a>
      </motion.div>
    </div>
  </section>;
}

function Word({ word, range, progress }: { word: string; range: [number, number]; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, range, [.16, 1]);
  return <motion.span style={{ opacity }}>{word} </motion.span>;
}

function Statement({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start .55', 'end 1.05'] });
  const words = company.introduction.heading.split(' ');
  return <section ref={ref} className="statement" id="introduction" data-shots="open open" data-tone="light" aria-labelledby="statement-title">
    <div className="statement-copy">
      <h2 id="statement-title" aria-label={company.introduction.heading}><span aria-hidden="true">
        {reducedMotion ? company.introduction.heading : words.map((word, i) => <Word key={i} word={word} progress={scrollYProgress} range={[i / words.length * .75, (i + 2) / words.length * .75]} />)}
      </span></h2>
      <p>{rich(company.introduction.text)}</p>
    </div>
  </section>;
}

function Expertise() {
  return <section id="expertise" data-tone="dark" aria-label="Our expertise">
    {services.map(service => <article key={service.id} id={service.id} className="chapter" data-shots={service.shots} data-side={service.side} aria-labelledby={`${service.id}-title`}>
      <div className="chapter-stage"><div className="chapter-copy">
        <h2 id={`${service.id}-title`}>{unbroken(service.title)}</h2>
        <p className="lead">{service.lead}</p>
        <p>{rich(service.description)}</p>
        <ul>{service.details.map(detail => <li className="key" key={detail}>{detail}</li>)}</ul>
        <a className="text-link" href={mailto(`Discuss ${service.title.toLowerCase()} with Pravardha Advisors`)}>Discuss your requirements</a>
      </div></div>
    </article>)}
  </section>;
}

function Outlook() {
  return <section id="outlook" data-tone="dark" aria-labelledby="outlook-title">
    <div className="outlook-intro" data-shots="chart"><div>
      <h2 id="outlook-title">{outlook.heading}</h2>
      <p className="lead">{outlook.text}</p>
    </div></div>
    {regions.map(region => <article key={region.id} id={region.id} className="region" data-shots={region.shot} aria-labelledby={`${region.id}-title`}><div>
      <h3 id={`${region.id}-title`}>{region.name}</h3>
      <p className="lead">{region.lead}</p>
      <p>{rich(region.text)}</p>
    </div></article>)}
  </section>;
}

function People({ reducedMotion, onContact }: { reducedMotion: boolean; onContact: (trigger: HTMLElement) => void }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-5%', '5%']);
  return <section ref={ref} className="people" id="about" data-cover data-tone="light" aria-labelledby="people-title">
    <figure className="portrait">
      <Guilloche width={640} height={760} band={26} />
      <div className="portrait-photo"><motion.img style={reducedMotion ? undefined : { y, scale: 1.12 }} src="/images/md_parul.webp" alt="Parul Gupta, Managing Partner at Pravardha Advisors" width="800" height="800" loading="lazy" /></div>
    </figure>
    <div className="people-copy">
      <h2 id="people-title">{company.partner.heading}</h2>
      <p>{rich(company.partner.text)}</p>
      <p>{rich(company.partner.note)}</p>
      <div className="signature"><h3>{company.partner.name}</h3><p>{company.partner.title}</p></div>
      <button type="button" className="button" aria-haspopup="dialog" aria-controls="contact-sheet" onClick={event => onContact(event.currentTarget)}>Speak with Parul</button>
    </div>
  </section>;
}

function Contact() {
  return <section className="contact" id="contact" data-shots="arrival" data-tone="light" aria-labelledby="contact-title"><div>
    <h2 id="contact-title">{company.contact.heading}</h2>
    <p className="lead">{company.contact.description}</p>
    <p>{rich(company.contact.invitation)}</p>
    <a className="button" href={mailto('An introduction to Pravardha Advisors')}>Email Parul</a>
    <p className="contact-email">{company.email}</p>
  </div></section>;
}

function Footer() {
  return <footer className="footer" data-tone="dark">
    <div className="footer-grid">
      <Brand />
      <div><h2>Our office</h2><address>{company.address}</address></div>
      <div><h2>Direct contact</h2><p>{company.partner.name}, {company.partner.title}</p><a href={`mailto:${company.email}`}>{company.email}</a></div>
      <nav aria-label="Footer navigation">{navigation.map(item => <a key={item.id} href={`#${item.id}`}>{item.label}</a>)}<a href="#home">Back to top</a></nav>
    </div>
    <div className="footer-base"><span>© {new Date().getFullYear()} {company.name}</span><span>Relief drawn from Mapzen terrain tiles: SRTM, GMTED2010 and ETOPO1. The ship is an illustration.</span></div>
  </footer>;
}

export default function App() {
  const [contactOpen, setContactOpen] = useState(false);
  const contactTrigger = useRef<HTMLElement | null>(null), lenis = useRef<Lenis | null>(null);
  const openContact = (trigger: HTMLElement) => { contactTrigger.current = trigger; setContactOpen(true); };
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (reducedMotion) return;
    const instance = lenis.current = new Lenis({ autoRaf: true, anchors: true, lerp: .11 });
    return () => { instance.destroy(); lenis.current = null; };
  }, [reducedMotion]);
  useHighlights(reducedMotion);
  useEffect(() => { if (contactOpen) lenis.current?.stop(); else lenis.current?.start(); }, [contactOpen]);

  return <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}><div className="site" data-motion={reducedMotion ? 'reduced' : 'full'}>
    <a className="skip-link" href="#main">Skip to content</a>
    <Voyage reducedMotion={reducedMotion} />
    <Header reducedMotion={reducedMotion} contactOpen={contactOpen} onContact={openContact} />
    <main id="main">
      <Hero reducedMotion={reducedMotion} />
      <Statement reducedMotion={reducedMotion} />
      <Expertise />
      <Outlook />
      <People reducedMotion={reducedMotion} onContact={openContact} />
      <Contact />
    </main>
    <Footer />
    <ContactSheet open={contactOpen} reducedMotion={reducedMotion} onDismiss={() => setContactOpen(false)} onClosed={() => contactTrigger.current?.focus({ preventScroll: true })} />
  </div></MotionConfig>;
}
