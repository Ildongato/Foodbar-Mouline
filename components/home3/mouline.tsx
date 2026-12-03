'use client';
/* oxlint-disable nextjs/no-img-element -- Local WebP srcsets and SVGs must also work in the static Pages entry without an image server. */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ArrowUpRight,
  ArrowUp,
  Menu as MenuIcon,
  X,
  Sprout,
  Soup,
  Croissant,
  Heart,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogTrigger,
} from '@/components/ui/dialog';
import MenuSection from './menu-section';
import ContactSection from './contact-section';
import GuestReviews from './guest-reviews';
import HeaderMill from './header-mill';
import HeroSlideshow from './hero-slideshow';
import GallerySection from './gallery-section';
import ClosureAnnouncement from './closure-notice';
import Jobs from './jobs';
import TodayHours from './today-hours';
import CulinaryIcon from './culinary-icon';
import { navigateToSection, useSectionNavigation } from './section-navigation';
import { useHeroScroll } from './use-hero-scroll';
import { useHeroFit } from './use-hero-fit';
import { usePhotoDepth } from './use-photo-depth';
import { business, restaurantSchema } from '@/lib/business';
import { type MenuMode } from '@/lib/menu';
import { type Intent } from '@/lib/contact';
import { assetPath } from '@/lib/hosting';

const links = [
  ['Menu', 'menu'],
  ['Over', 'over-ons'],
  ['Reviews', 'reviews'],
  ['Foto’s', 'fotos'],
  ['Catering', 'catering'],
  ['Vacatures', 'vacatures'],
  ['Contact', 'contact'],
];
const primaryLinks = links.filter(([, id]) =>
  ['menu', 'over-ons', 'fotos', 'catering', 'vacatures'].includes(id),
);
const expandedLinks = [
  ['Menu', 'menu'],
  ['Over ons', 'over-ons'],
  ['Galerij', 'fotos'],
  ['Catering', 'catering'],
  ['Vacatures', 'vacatures'],
  ['Contact', 'contact'],
];
function Photo({
  name,
  alt,
  sizes = '(max-width: 700px) 100vw, 55vw',
}: {
  name: string;
  alt: string;
  sizes?: string;
}) {
  return (
    <img
      src={assetPath(`/images/${name}-1280.webp`)}
      srcSet={`${assetPath(`/images/${name}-640.webp`)} 640w, ${assetPath(`/images/${name}-1280.webp`)} 1280w`}
      sizes={sizes}
      width="1280"
      height="853"
      loading="lazy"
      decoding="async"
      alt={alt}
    />
  );
}
export default function MoulineHome3() {
  useSectionNavigation();
  const aboutPhotoRef = useRef<HTMLDivElement>(null);
  usePhotoDepth(aboutPhotoRef, 'viewport');
  const { heroRef, informationRef } = useHeroFit();
  const { headerRef, navSlotRef, millRef, wordmarkRef, slotRef } =
    useHeroScroll(heroRef);
  const [active, setActive] = useState('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const menuDestination = useRef<string | null>(null);
  const [mode, setMode] = useState<MenuMode>('onsite');
  const [intent, setIntent] = useState<Intent>('Reservatie');
  const [requestOpen, setRequestOpen] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  useEffect(() => {
    // Legacy Google links carry the menu choice through their redirect.
    // Read after hydration so the static HTML and first client render agree.
    const followMenuLink = () => {
      setMode(
        new URLSearchParams(window.location.search).get('menu') === 'takeaway'
          ? 'takeaway'
          : 'onsite',
      );
    };
    followMenuLink();
    window.addEventListener('popstate', followMenuLink);
    return () => window.removeEventListener('popstate', followMenuLink);
  }, []);
  useEffect(() => {
    // Navigation observation is optional; content never depends on an observer.
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              for (const e of entries)
                if (e.isIntersecting) setActive(e.target.id);
            },
            { rootMargin: '-15% 0px -60% 0px' },
          );
    document
      .querySelectorAll('main section[id]:not(#contact-request)')
      .forEach((section) => observer?.observe(section));
    return () => {
      observer?.disconnect();
    };
  }, []);
  function chooseMenu(next: MenuMode) {
    setMode(next);
    setMobileOpen(false);
    const url = new URL(window.location.href);
    if (next === 'takeaway') url.searchParams.set('menu', next);
    else url.searchParams.delete('menu');
    window.history.replaceState(window.history.state, '', url);
  }
  function openContact(next: Intent) {
    // Reveal the mobile panel before the link's native anchor navigation.
    flushSync(() => {
      setIntent(next);
      setRequestOpen(true);
      setMobileOpen(false);
    });
    requestAnimationFrame(() => {
      document
        .getElementById('contact-request')
        ?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    const followRequest = () => {
      if (window.location.hash !== '#contact-request') return;
      setRequestOpen(true);
      requestAnimationFrame(() => {
        navigateToSection('contact-request', false);
      });
    };
    followRequest();
    window.addEventListener('hashchange', followRequest);
    return () => window.removeEventListener('hashchange', followRequest);
  }, []);
  useEffect(() => {
    type Context = {
      registerTool: (
        tool: {
          name: string;
          title: string;
          description: string;
          inputSchema: object;
          annotations: object;
          execute: (input: unknown) => unknown;
        },
        options: { signal: AbortSignal },
      ) => Promise<void> | void;
    };
    const context = (document as Document & { modelContext?: Context })
      .modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    const tools = [
      {
        name: 'show_mouline_menu',
        title: 'Toon de Mouline-menukaart',
        description:
          'Open het menu ter plaatse of takeaway. Plaatst geen bestelling.',
        inputSchema: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['onsite', 'takeaway'] },
          },
          required: ['mode'],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false, untrustedContentHint: false },
        execute(input: unknown) {
          const value = (input as { mode?: unknown })?.mode;
          if (value !== 'onsite' && value !== 'takeaway')
            throw new Error('mode must be onsite or takeaway');
          flushSync(() => {
            chooseMenu(value);
          });
          navigateToSection('menu');
          return { mode: value, section: 'menu', orderPlaced: false };
        },
      },
      {
        name: 'start_mouline_contact',
        title: 'Start een contactaanvraag',
        description:
          'Open het formulier voor reservatie, catering of een vraag. Verzendt niets en bevestigt geen tafel.',
        inputSchema: {
          type: 'object',
          properties: {
            intent: {
              type: 'string',
              enum: ['Reservatie', 'Catering', 'Andere vraag'],
            },
          },
          required: ['intent'],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false, untrustedContentHint: false },
        execute(input: unknown) {
          const value = (input as { intent?: unknown })?.intent;
          if (
            !['Reservatie', 'Catering', 'Andere vraag'].includes(String(value))
          )
            throw new Error('Invalid intent');
          flushSync(() => {
            setIntent(value as Intent);
            setRequestOpen(true);
            setMobileOpen(false);
          });
          navigateToSection('contact-request', false);
          document
            .getElementById('contact-request')
            ?.focus({ preventScroll: true });
          return { intent: value, section: 'contact', submitted: false };
        },
      },
    ];
    for (const tool of tools)
      try {
        Promise.resolve(
          context.registerTool(tool, { signal: lifecycle.signal }),
        ).catch(() => {});
      } catch {
        /* Normal UI remains available. */
      }
    return () => lifecycle.abort();
  }, []);
  return (
    <>
      <ClosureAnnouncement />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(restaurantSchema()).replace(/</g, '\\u003c'),
        }}
      />
      <a href="#main" className="skip-link">
        Ga naar de inhoud
      </a>
      <div className="header-space" aria-hidden="true" />
      <header className="site-header" ref={headerRef}>
        <div className="header-inner container">
          <nav aria-label="Hoofdnavigatie">
            {primaryLinks.map(([label, id]) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={id === 'menu' ? () => chooseMenu('onsite') : undefined}
                aria-current={active === id ? 'location' : undefined}
              >
                {label}
              </a>
            ))}
          </nav>
          <Dialog
            open={mobileOpen}
            onOpenChange={(open) => {
              if (open) menuDestination.current = null;
              setMobileOpen(open);
            }}
          >
            <DialogTrigger
              ref={menuTrigger}
              className="mobile-trigger"
              aria-label="Navigatiemenu openen"
            >
              <MenuIcon size={23} />
            </DialogTrigger>
            <DialogContent
              className="mobile-menu translate-x-0 translate-y-0"
              showCloseButton={false}
              finalFocus={() =>
                menuDestination.current ? false : menuTrigger.current
              }
            >
              <DialogTitle className="sr-only">Navigatie</DialogTitle>
              <DialogDescription className="sr-only">
                Navigeer naar een onderdeel van de Mouline-website.
              </DialogDescription>
              <DialogClose
                className="icon-button mobile-menu-close"
                aria-label="Navigatiemenu sluiten"
              >
                <X size={28} strokeWidth={1.25} />
              </DialogClose>
              <div className="mobile-menu-composition">
                <nav aria-label="Uitgebreide navigatie">
                  {expandedLinks.map(([label, id]) => (
                    <a
                      href={`#${id}`}
                      key={id}
                      aria-current={active === id ? 'location' : undefined}
                      onClick={(event) => {
                        if (
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        )
                          return;
                        event.preventDefault();
                        menuDestination.current = id;
                        flushSync(() => {
                          if (id === 'menu') chooseMenu('onsite');
                          setMobileOpen(false);
                        });
                        // Base UI releases its scroll lock in the next task.
                        // Navigate alongside the exit fade, not after it finishes.
                        window.setTimeout(() => navigateToSection(id), 0);
                      }}
                    >
                      {label}
                    </a>
                  ))}
                </nav>
                <div className="mobile-menu-art" aria-hidden="true">
                  <span
                    style={{
                      maskImage: `url("${assetPath('/home3/images/mouline-house-outline.svg')}")`,
                    }}
                  />
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <span className="brand-slot" ref={navSlotRef} aria-hidden="true" />
          <a
            className="brand"
            ref={millRef}
            href="#home"
            aria-label="Mouline, naar boven"
          >
            <HeaderMill />
          </a>
          <a className="button header-cta" href="#contact">
            Contact <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <main id="main">
        <section
          className="hero"
          id="home"
          ref={heroRef}
          aria-label="Welkom bij Mouline"
        >
          <div className="hero-title container">
            <h1
              className="hero-wordmark"
              ref={wordmarkRef}
              aria-label="Mouline Foodbar"
            >
              <span className="hero-word hero-word-left" aria-hidden="true">
                Mouline
              </span>
              <span
                className="hero-mill-slot"
                ref={slotRef}
                aria-hidden="true"
              />
              <span className="hero-word hero-word-right" aria-hidden="true">
                Foodbar
              </span>
            </h1>
            <div className="hero-caption">
              <p className="hero-founded">(Sinds 2019)</p>
              <p className="hero-location">Ekeren</p>
            </div>
          </div>
          <HeroSlideshow />
          <aside
            ref={informationRef}
            className="practical container"
            aria-label="Praktische informatie"
          >
            <p>
              Ontbijt <strong>tot 11u</strong>
              <span className="meal-separator" aria-hidden="true">
                •
              </span>
              Lunch vanaf 11u
            </p>
            <a
              className="takeaway-detail"
              href="#menu"
              onClick={() => chooseMenu('takeaway')}
            >
              <CulinaryIcon categoryId="takeaway" />
              <span>
                Takeaway <strong>bestel voor 11u</strong>
              </span>
            </a>
            <TodayHours />
          </aside>
        </section>
        <div className="menu-chapter">
          <MenuSection
            mode={mode}
            onModeChange={chooseMenu}
            onReserve={() => openContact('Reservatie')}
          />
        </div>
        <div className="about-chapter">
          <section
            id="over-ons"
            className="about-section container"
            aria-labelledby="about-title"
          >
            <div className="about-photo" ref={aboutPhotoRef}>
              <div className="about-photo-layer">
                <img
                  src={assetPath('/images/home3-caroline-941.webp')}
                  srcSet={`${assetPath('/images/home3-caroline-640.webp')} 640w, ${assetPath('/images/home3-caroline-941.webp')} 941w`}
                  sizes="(max-width: 650px) calc(100vw - 40px), (max-width: 800px) calc(100vw - 56px), (max-width: 1408px) 40vw, 550px"
                  width="941"
                  height="1672"
                  loading="lazy"
                  decoding="async"
                  alt="Caroline begroet je met een glimlach en een opgestoken hand bij Mouline"
                />
              </div>
            </div>
            <div className="about-content">
              <div className="about-copy">
                <h2 id="about-title">Over Mouline</h2>
                <p className="about-intro">
                  Ik ben Caroline. Na mijn opleiding als kok en kelner aan
                  Spermalie in Brugge droomde ik ervan om ooit mijn eigen zaak te
                  openen. In 2019 werd die droom werkelijkheid met Mouline.
                </p>
                <p>
                  Elke dag staan verse producten, huisgemaakte bereidingen en
                  een warm onthaal centraal. Ook bij takeaway vinden we het
                  belangrijk dat het vlot gaat, zonder in te boeten op kwaliteit
                  of vriendelijkheid.
                </p>
              </div>
              <ul className="about-values">
                <li>
                  <div className="about-value-heading">
                    <Sprout size={20} strokeWidth={1.5} aria-hidden="true" />
                    <h3>Vers</h3>
                  </div>
                  <p>
                    Dagelijkse levering van verse producten, zorgvuldig gekozen
                    voor onze gerechten.
                  </p>
                </li>
                <li>
                  <div className="about-value-heading">
                    <Soup size={20} strokeWidth={1.5} aria-hidden="true" />
                    <h3>Huisgemaakt</h3>
                  </div>
                  <p>
                    Onze smeersalades maken we zelf, met aandacht voor smaak en
                    kwaliteit.
                  </p>
                </li>
                <li>
                  <div className="about-value-heading">
                    <Croissant size={20} strokeWidth={1.5} aria-hidden="true" />
                    <h3>Van bij de bakker</h3>
                  </div>
                  <p>
                    Voor onze patisserie werken we samen met een bakker die elke
                    dag vers levert.
                  </p>
                </li>
                <li>
                  <div className="about-value-heading">
                    <Heart size={20} strokeWidth={1.5} aria-hidden="true" />
                    <h3>Gastvrij</h3>
                  </div>
                  <p>
                    Een vlotte uithaal, persoonlijke service en vooral een
                    vriendelijk onthaal voor elke klant.
                  </p>
                </li>
              </ul>
            </div>
          </section>
        </div>
        <GallerySection />
        <GuestReviews />
        <section id="catering" className="catering-section">
          <div className="catering-inner container">
            <div className="catering-copy">
              <h2>Catering</h2>
              <p>
                Ontbijt, broodjes en hapjes voor vergaderingen, recepties en
                andere momenten.
              </p>
              <p className="catering-weekend">
                Ook in het weekend mogelijk vanaf 20 personen.
                <br />
                Neem gerust contact op voor de mogelijkheden.
              </p>
              <a
                href="#contact-request"
                onClick={() => openContact('Catering')}
                className="text-link"
              >
                Vraag catering aan <ArrowUpRight size={18} />
              </a>
            </div>
            <Photo
              name="broodjes"
              alt="Een toonbank vol belegde broodjes voor catering bij Foodbar Mouline"
              sizes="(max-width: 800px) 100vw, 50vw"
            />
          </div>
          <Jobs />
        </section>
        <ContactSection
          intent={intent}
          onIntentChange={setIntent}
          requestOpen={requestOpen}
          onRequestOpenChange={setRequestOpen}
        />
      </main>
      <footer className="site-footer">
        <div className="footer-inner container">
          <a href="#home" aria-label="Mouline, naar boven">
            <img
              src={assetPath('/home3/images/logo-ink.svg')}
              width="110"
              height="78"
              alt="Foodbar Mouline"
            />
          </a>
          <p>
            Ontbijt. Lunch. Takeaway. Catering.
            <span>© {new Date().getFullYear()} Foodbar Mouline</span>
          </p>
          <div className="footer-links">
            <a href={business.instagram} target="_blank" rel="noreferrer">
              Instagram <ArrowUpRight size={14} />
            </a>
            <button onClick={() => setPrivacy(true)}>Privacy</button>
            <a href="#home" aria-label="Terug naar boven">
              <ArrowUp size={18} />
            </a>
          </div>
        </div>
      </footer>
      <Dialog open={privacy} onOpenChange={setPrivacy}>
        <DialogContent className="privacy-dialog" showCloseButton={false}>
          <DialogClose
            className="privacy-close icon-button"
            aria-label="Privacy sluiten"
          >
            <X size={23} />
          </DialogClose>
          <DialogTitle>Privacy</DialogTitle>
          <DialogDescription>
            Over je gegevens op deze website.
          </DialogDescription>
          <p>
            De gegevens die je via het formulier invult, worden gebruikt om je
            aanvraag te beantwoorden. Bij een actieve verzendkoppeling wordt je
            aanvraag per e-mail bezorgd aan Mouline.
          </p>
          <p>Je formuliergegevens worden niet in je browser opgeslagen.</p>
          <p>
            Bij actieve Google-reviews geldt ook het{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noreferrer"
            >
              privacybeleid van Google
            </a>
            . Op Google Maps zijn de{' '}
            <a
              href="https://maps.google.com/help/terms_maps/"
              target="_blank"
              rel="noreferrer"
            >
              Google Maps-gebruiksvoorwaarden
            </a>{' '}
            van toepassing.
          </p>
          <p>
            Een vraag over je gegevens? Mail{' '}
            <a href={`mailto:${business.email}`}>{business.email}</a>.
          </p>
          <a
            className="text-link"
            href="https://www.mouline.be/privacy.html"
            target="_blank"
            rel="noreferrer"
          >
            Bekijk het privacybeleid van Mouline <ArrowUpRight size={16} />
          </a>
        </DialogContent>
      </Dialog>
    </>
  );
}
