import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARC_SLOTS,
  BITS,
  FLAVOURS,
  HERO_BITS,
  INSIDE_STEPS,
  INTRO_VIDEO_URL,
  clamp,
  easeEntrance,
  easeGlide,
  easeInOutQuad,
  hexWithAlpha,
  lerp,
  mod5,
  mulberry32,
  spriteStyle,
} from './data/flavours.js';
import { AccountModal } from './components/AccountModal.jsx';
import { AdminModal } from './components/AdminModal.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { CatalogueModal } from './components/CatalogueModal.jsx';
import { CheckoutModal } from './components/CheckoutModal.jsx';
import { api, setAuthToken } from './services/api.js';
import { BarEngine } from './three/barEngine.js';

function createStormSeeds() {
  const rand = mulberry32(42077);
  const out = [];
  for (let i = 0; i < 20; i++) {
    out.push({
      angle: rand() * Math.PI * 2,
      phase: i / 20 + rand() * 0.03,
      spin: (rand() > 0.5 ? 1 : -1) * (240 + rand() * 120),
      sizeFactor: 0.7 + rand() * 0.7,
      useActiveBit: i < 14,
      fallbackBit: Math.floor(rand() * 5),
    });
  }
  return out;
}

let measureCtx = null;
function measureArchivoWidth(text) {
  if (!measureCtx) {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }
  if (!measureCtx) return text.length * 60;
  measureCtx.font = '400 100px "Archivo Black", sans-serif';
  return measureCtx.measureText(text).width;
}

function StrideMark({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <circle className="disc" cx="60" cy="60" r="58" fill="#1c1a1f" />
      <path
        className="mtn"
        d="M22 80 L48 40 L64 62 L78 46 L98 80 Z"
        fill="#f0e8e0"
      />
    </svg>
  );
}

function StepIcon({ idx }) {
  if (idx === 0) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    );
  }
  if (idx === 1) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="8" cy="8" rx="3" ry="5" transform="rotate(-30 8 8)" />
        <ellipse cx="16" cy="8" rx="3" ry="5" transform="rotate(30 16 8)" />
        <ellipse cx="8" cy="16" rx="3" ry="5" transform="rotate(30 8 16)" />
        <ellipse cx="16" cy="16" rx="3" ry="5" transform="rotate(-30 16 16)" />
      </svg>
    );
  }
  if (idx === 2) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

export default function App() {
  const reducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // Intro & Hero state
  const [introPhase, setIntroPhase] = useState(reducedMotion ? 'done' : 'video');
  const [introFading, setIntroFading] = useState(false);
  const [heroEntered, setHeroEntered] = useState(reducedMotion);
  const [activeFlavour, setActiveFlavour] = useState(1); // Berry Oat default
  const [titleFlavour, setTitleFlavour] = useState(1);
  const [countText, setCountText] = useState('02');
  const [autoplay, setAutoplay] = useState(!reducedMotion);
  const [titleFontSize, setTitleFontSize] = useState(null);

  // Nav & section visibility state
  const [navActive, setNavActive] = useState('flavors');
  const [navTheme, setNavTheme] = useState('hero');
  const [shopInView, setShopInView] = useState(false);
  const [rangeInView, setRangeInView] = useState(false);

  // Inside section state
  const [insideStep, setInsideStep] = useState(0);
  const [dispInsideStep, setDispInsideStep] = useState(0);
  const [dispInsideFlavour, setDispInsideFlavour] = useState(1);

  // Builder 3-pack state
  const [slots, setSlots] = useState([null, null, null]);
  const [glowColor, setGlowColor] = useState('rgba(148,189,180,0.72)');
  const [buyAdded, setBuyAdded] = useState(false);

  // Cart & Full-Stack Storefront state
  const [cartItems, setCartItems] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [dbProducts, setDbProducts] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState('login');
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState('orders');
  const [adminOpen, setAdminOpen] = useState(false);
  const modalOpenRef = useRef(false);

  useEffect(() => {
    modalOpenRef.current = cartOpen || authOpen || catalogueOpen || checkoutOpen || accountOpen || adminOpen;
  }, [cartOpen, authOpen, catalogueOpen, checkoutOpen, accountOpen, adminOpen]);

  const reloadProducts = useCallback(() => {
    api
      .listProducts()
      .then((res) => setDbProducts(res.products))
      .catch(() => {
        // ignore transient network errors
      });
  }, []);

  useEffect(() => {
    reloadProducts();
  }, [reloadProducts]);

  // Refs for DOM & Engine
  const engineRef = useRef(null);
  const videoRef = useRef(null);
  const heroRef = useRef(null);
  const revealRef = useRef(null);
  const arcRef = useRef(null);
  const titleRef = useRef(null);
  const countRef = useRef(null);
  const bitsRefs = useRef([]);

  const insideRef = useRef(null);
  const inDarkRef = useRef(null);
  const inBackFrameRef = useRef(null);
  const inFrontRef = useRef(null);
  const inFrontFrameRef = useRef(null);
  const inNumRef = useRef(null);
  const inBarRef = useRef(null);
  const inHeadRef = useRef(null);
  const inCapRef = useRef(null);
  const stormRefs = useRef([]);
  const stormSeeds = useMemo(() => createStormSeeds(), []);

  const shopRef = useRef(null);
  const cardsRef = useRef(null);
  const cardRefs = useRef([]);
  const pkRefs = useRef([]);

  const rangeRef = useRef(null);
  const glowRef = useRef(null);
  const slotBarRefs = useRef([]);
  const basketChipRef = useRef(null);
  const badgeRef = useRef(null);

  const pillRef = useRef(null);
  const pillLinkRefs = useRef([]);
  const pillHlRef = useRef(null);

  // Mutable animation state inside RAF
  const animRef = useRef({
    pos: reducedMotion ? 1 : -2.6,
    target: 1,
    activeFlavour: 1,
    heroEntered: reducedMotion,
    autoplay: !reducedMotion,
    lastInteraction: performance.now(),
    posTween: null,
    reveal: null,
    pendingFlavColor: '#ab9ac4',
    drag: {
      down: false,
      active: false,
      pointerId: -1,
      startX: 0,
      pos0: 1,
      lastX: 0,
      lastT: 0,
      vel: 0,
    },
    scroll: {
      active: false,
      current: 0,
      target: 0,
    },
    flip: {
      step: 0,
      ry: 0,
      from: 0,
      to: 0,
      start: 0,
      dur: 0,
      tweening: false,
      swapped: true,
    },
    cardTilt: [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
    poke: {
      flavour: -1,
      start: 0,
    },
    phoneSnapped: false,
    packTouched: false,
    packAutoFilled: false,
  });

  // Compute unit & layout metrics
  const computeMetrics = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const heroH = heroRef.current ? heroRef.current.clientHeight || vh : vh;
    const isPhone = vw < 820;
    const u = isPhone ? Math.min(vw / 560, heroH / 980) : Math.min(vw / 1440, vh / 900);
    document.documentElement.style.setProperty('--u', `${u}px`);
    document.documentElement.style.setProperty('--vh', `${vh}px`);
    return { vw, vh, heroH, isPhone, u };
  }, []);

  // Fit hero title font size cleanly
  const fitTitleSize = useCallback((flavIdx) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const heroH = heroRef.current ? heroRef.current.clientHeight || vh : vh;
    const isPhone = vw < 820;
    const u = isPhone ? Math.min(vw / 560, heroH / 980) : Math.min(vw / 1440, vh / 900);
    const name = FLAVOURS[flavIdx].name.toUpperCase();

    if (isPhone) {
      const words = name.split(' ');
      let maxW = 100;
      for (const word of words) {
        maxW = Math.max(maxW, measureArchivoWidth(word));
      }
      const base = Math.min(64, Math.max(40, 0.125 * vw));
      const fit = ((vw - 36) * 100) / maxW;
      setTitleFontSize(Math.min(base, fit));
    } else {
      const w = Math.max(100, measureArchivoWidth(name));
      setTitleFontSize(Math.min(96 * u, (760 * u * 100) / w));
    }
  }, []);

  // Animate title letters & counter crossfade on flavour swap
  const triggerFlavourUI = useCallback(
    (newFlav, dir) => {
      const st = animRef.current;
      st.activeFlavour = newFlav;
      setActiveFlavour(newFlav);

      // Update storm active bit sprites immediately if needed
      stormRefs.current.forEach((el, i) => {
        if (!el) return;
        const seed = stormSeeds[i];
        const bitIdx = seed.useActiveBit ? FLAVOURS[newFlav].bit : seed.fallbackBit;
        const css = spriteStyle(BITS[bitIdx], 0);
        el.style.backgroundSize = css.backgroundSize;
        el.style.backgroundPosition = css.backgroundPosition;
      });

      if (reducedMotion) {
        setTitleFlavour(newFlav);
        fitTitleSize(newFlav);
        setCountText(`0${newFlav + 1}`);
        setDispInsideFlavour(newFlav);
        return;
      }

      // Title letter-rise with fade
      const titleEl = titleRef.current;
      if (titleEl) {
        const oldChars = titleEl.querySelectorAll('.title-char');
        oldChars.forEach((ch, idx) => {
          ch.animate(
            [
              { transform: 'translateY(0%)', opacity: 1 },
              { transform: `translateY(${dir >= 0 ? -110 : 110}%)`, opacity: 0 },
            ],
            {
              duration: 300,
              delay: idx * 11,
              easing: 'cubic-bezier(0.45, 0, 0.75, 0.3)',
              fill: 'forwards',
            },
          );
        });
      }

      setTimeout(() => {
        setTitleFlavour(newFlav);
        fitTitleSize(newFlav);
        requestAnimationFrame(() => {
          const el = titleRef.current;
          if (!el) return;
          const newChars = el.querySelectorAll('.title-char');
          newChars.forEach((ch, idx) => {
            ch.animate(
              [
                { transform: `translateY(${dir >= 0 ? 110 : -110}%)`, opacity: 0 },
                { transform: 'translateY(0%)', opacity: 1 },
              ],
              {
                duration: 620,
                delay: 120 + idx * 22,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'both',
              },
            );
          });
        });
      }, 150);

      // Counter soft crossfade
      const cEl = countRef.current;
      let cOutAnim = null;
      if (cEl) {
        cOutAnim = cEl.animate(
          [
            { translate: '0 0', opacity: 1 },
            { translate: '0 -10px', opacity: 0 },
          ],
          { duration: 220, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' },
        );
      }
      setTimeout(() => {
        setCountText(`0${newFlav + 1}`);
        if (cEl) {
          cOutAnim?.cancel();
          cEl.animate(
            [
              { translate: '0 14px', opacity: 0 },
              { translate: '0 0', opacity: 1 },
            ],
            { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }
      }, 60);

      // If Section 2 is currently on step 04, crossfade its headline
      if (st.flip.step === 3) {
        const hEl = inHeadRef.current;
        if (hEl) {
          const hOut = hEl.animate(
            [
              { translate: '0 0', opacity: 1 },
              { translate: '0 -10px', opacity: 0 },
            ],
            { duration: 240, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' },
          );
          setTimeout(() => {
            setDispInsideFlavour(newFlav);
            hOut.cancel();
            hEl.animate(
              [
                { translate: '0 14px', opacity: 0 },
                { translate: '0 0', opacity: 1 },
              ],
              { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            );
          }, 40);
        } else {
          setDispInsideFlavour(newFlav);
        }
      } else {
        setDispInsideFlavour(newFlav);
      }
    },
    [fitTitleSize, reducedMotion, stormSeeds],
  );

  // Start circular feathered colour reveal
  const startColourReveal = useCallback(
    (newFlav) => {
      const st = animRef.current;
      const newColor = FLAVOURS[newFlav].color;
      const revEl = revealRef.current;

      // Finish any running reveal at once
      if (st.reveal) {
        document.documentElement.style.setProperty('--flav', st.reveal.color);
        st.pendingFlavColor = st.reveal.color;
        if (revEl) {
          revEl.style.setProperty('--rv', 'transparent');
          revEl.style.maskImage = '';
          revEl.style.webkitMaskImage = '';
          revEl.style.clipPath = 'circle(0 at 50% 50%)';
        }
        st.reveal = null;
      }

      if (reducedMotion) {
        document.documentElement.style.setProperty('--flav', newColor);
        st.pendingFlavColor = newColor;
        return;
      }

      const { vw, heroH, isPhone, u } = computeMetrics();
      const cx = vw / 2;
      const cy = isPhone ? heroH * 0.4 : heroH / 2 - 78 * u;
      const R =
        1.45 *
        Math.max(
          Math.hypot(cx, cy),
          Math.hypot(vw - cx, cy),
          Math.hypot(cx, heroH - cy),
          Math.hypot(vw - cx, heroH - cy),
        );

      if (revEl) {
        revEl.style.setProperty('--rv', newColor);
        revEl.style.clipPath = 'none';
      }

      st.reveal = {
        start: performance.now(),
        dur: 420,
        color: newColor,
        cx,
        cy,
        R,
      };
    },
    [computeMetrics, reducedMotion],
  );

  // Navigate carousel to target slot index
  const goTo = useCallback(
    (newTarget, customDur) => {
      const st = animRef.current;
      st.lastInteraction = performance.now();
      const prevFlav = st.activeFlavour;
      const nextFlav = mod5(newTarget);
      const dir = newTarget >= st.target ? 1 : -1;
      st.target = newTarget;

      if (reducedMotion) {
        st.pos = newTarget;
        st.posTween = null;
        if (nextFlav !== prevFlav) {
          startColourReveal(nextFlav);
          triggerFlavourUI(nextFlav, dir);
        }
        return;
      }

      const slotsMoved = Math.abs(newTarget - st.pos);
      const dur = customDur ?? 650 + Math.max(0, slotsMoved - 1) * 160;
      st.posTween = {
        from: st.pos,
        to: newTarget,
        start: performance.now(),
        dur,
        ease: easeGlide,
        swapped: nextFlav === prevFlav,
        dir,
      };
    },
    [reducedMotion, startColourReveal, triggerFlavourUI],
  );

  // Enter hero from intro
  const enterHero = useCallback(() => {
    const st = animRef.current;
    if (st.heroEntered) return;
    st.heroEntered = true;
    st.lastInteraction = performance.now();

    document.body.classList.remove('locked');
    setIntroFading(true);
    setTimeout(() => setIntroPhase('done'), 460);
    setHeroEntered(true);

    if (!reducedMotion) {
      st.pos = -2.6;
      st.target = 1;
      st.posTween = {
        from: -2.6,
        to: 1,
        start: performance.now(),
        dur: 1700,
        ease: easeEntrance,
        swapped: true,
        dir: 1,
      };

      // Floating bits entrance & infinite composite-add drift
      bitsRefs.current.forEach((el, i) => {
        if (!el) return;
        const rot = HERO_BITS[i].rot;
        el.animate([{ opacity: 0 }, { opacity: 0.6 }], {
          duration: 900,
          delay: 300 + 90 * i,
          easing: 'ease-out',
          fill: 'forwards',
        });
        const dx = (i % 2 === 0 ? 1 : -1) * (12 + (i % 3));
        const dy = -(22 + 3 * i);
        const drot = (i % 2 === 0 ? 1 : -1) * (10 + (i % 3));
        el.animate(
          [
            { transform: `translate(-50%, -50%) rotate(${rot}deg)` },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot + drot}deg)` },
          ],
          {
            duration: 7000 + 900 * i,
            iterations: Infinity,
            direction: 'alternate',
            easing: 'ease-in-out',
            composite: 'replace',
          },
        );
      });
    } else {
      st.pos = 1;
      st.target = 1;
      bitsRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.opacity = '0.55';
        el.style.transform = `translate(-50%, -50%) rotate(${HERO_BITS[i].rot}deg)`;
      });
    }
  }, [reducedMotion]);

  // Intro video & logo stamp lifecycle
  useEffect(() => {
    if (reducedMotion) {
      document.body.classList.remove('locked');
      bitsRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.opacity = '0.55';
        el.style.transform = `translate(-50%, -50%) rotate(${HERO_BITS[i].rot}deg)`;
      });
      return;
    }

    let stampTriggered = false;
    let playbackStarted = false;
    let stampTimer = null;
    let holdTimer = null;

    const showStamp = () => {
      if (stampTriggered || animRef.current.heroEntered) return;
      stampTriggered = true;
      const vid = videoRef.current;
      if (vid) vid.pause();
      setIntroPhase('stamp');
      holdTimer = window.setTimeout(() => {
        enterHero();
      }, 380 + 650);
    };

    const failsafeTimer = window.setTimeout(() => {
      enterHero();
    }, 9000);

    const startTimeout = window.setTimeout(() => {
      if (!playbackStarted) showStamp();
    }, 3500);

    const vid = videoRef.current;
    const startPlayback = () => {
      if (!vid || playbackStarted || stampTriggered) return;
      playbackStarted = true;
      try {
        vid.currentTime = 0.55;
      } catch {
        // ignore seek error before metadata
      }
      vid.play().catch(() => {
        showStamp();
      });
    };

    const onTimeUpdate = () => {
      if (vid && vid.currentTime >= 4.6) {
        showStamp();
      }
    };

    if (vid) {
      if (vid.readyState >= 3) {
        startPlayback();
      } else {
        vid.addEventListener('canplay', startPlayback, { once: true });
      }
      vid.addEventListener('timeupdate', onTimeUpdate);
      vid.addEventListener('ended', showStamp, { once: true });
      vid.addEventListener('error', showStamp, { once: true });
    }

    return () => {
      window.clearTimeout(failsafeTimer);
      window.clearTimeout(startTimeout);
      if (stampTimer) window.clearTimeout(stampTimer);
      if (holdTimer) window.clearTimeout(holdTimer);
      if (vid) {
        vid.removeEventListener('canplay', startPlayback);
        vid.removeEventListener('timeupdate', onTimeUpdate);
        vid.removeEventListener('ended', showStamp);
        vid.removeEventListener('error', showStamp);
      }
    };
  }, [enterHero, reducedMotion]);

  // Update nav sliding highlight position whenever navActive or viewport size changes
  const updatePillHighlight = useCallback(() => {
    const idxMap = { flavors: 0, inside: 1, shop: 2, range: 3 };
    const activeEl = pillLinkRefs.current[idxMap[navActive]];
    const hl = pillHlRef.current;
    if (activeEl && hl) {
      hl.style.left = `${activeEl.offsetLeft}px`;
      hl.style.width = `${activeEl.offsetWidth}px`;
    }
  }, [navActive]);

  useEffect(() => {
    updatePillHighlight();
  }, [navActive, updatePillHighlight, heroEntered]);

  // Main WebGL Engine + Frame Loop + Smooth Scroll + Traveller
  useEffect(() => {
    const canvas = document.getElementById('gl');
    if (!canvas) return;
    const engine = new BarEngine(canvas);
    engineRef.current = engine;
    document.body.classList.add('gl');

    const syncAllSizes = () => {
      const { vw, vh, isPhone } = computeMetrics();
      engine.resize(vw, vh);
      fitTitleSize(animRef.current.activeFlavour);
      updatePillHighlight();

      // Section 2 scale
      const k = isPhone ? Math.min(vw / 390, vh / 780) : Math.min(vw / 1440, vh / 900);
      const tStr = `translate(-50%, -50%) scale(${k})`;
      if (inBackFrameRef.current) inBackFrameRef.current.style.transform = tStr;
      if (inFrontFrameRef.current) inFrontFrameRef.current.style.transform = tStr;
    };

    syncAllSizes();
    document.fonts.ready.then(() => {
      fitTitleSize(animRef.current.activeFlavour);
      updatePillHighlight();
    });

    window.addEventListener('resize', syncAllSizes);

    // Wheel smooth scrolling (desktop mouse/trackpad)
    const isTouchDevice = () =>
      window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches;

    const onWheel = (e) => {
      const st = animRef.current;
      if (
        e.ctrlKey ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ||
        isTouchDevice() ||
        reducedMotion ||
        modalOpenRef.current ||
        document.body.classList.contains('locked')
      ) {
        return;
      }
      e.preventDefault();
      if (!st.scroll.active) {
        st.scroll.current = window.scrollY;
        st.scroll.target = window.scrollY;
        st.scroll.active = true;
      }
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      st.scroll.target = clamp(st.scroll.target + e.deltaY, 0, maxScroll);
    };

    const stopSmoothScroll = () => {
      animRef.current.scroll.active = false;
    };

    const onKeyDown = (e) => {
      stopSmoothScroll();
      if (document.body.classList.contains('locked')) return;
      const heroEl = heroRef.current;
      if (!heroEl) return;
      const r = heroEl.getBoundingClientRect();
      const visH = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
      if (visH < r.height * 0.5) return;

      if (e.key === 'ArrowRight') {
        goTo(animRef.current.target + 1);
      } else if (e.key === 'ArrowLeft') {
        goTo(animRef.current.target - 1);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', stopSmoothScroll, { passive: true });

    let frameId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const evalArcSlot = (k, cx, cy, u, xSpread) => {
      const absK = Math.min(4, Math.abs(k));
      const sign = k < 0 ? -1 : 1;
      const lo = Math.floor(absK);
      const hi = Math.min(4, lo + 1);
      const frac = absK - lo;
      const s0 = ARC_SLOTS[lo];
      const s1 = ARC_SLOTS[hi];

      const dx = lerp(s0.dx, s1.dx, frac);
      const dy = lerp(s0.dy, s1.dy, frac);
      const h = lerp(s0.h, s1.h, frac);
      const rz = lerp(s0.rz, s1.rz, frac);
      const ry = lerp(s0.ry, s1.ry, frac);

      const op = absK <= 3.3 ? 1 : absK >= 3.9 ? 0 : 1 - (absK - 3.3) / 0.6;

      return {
        x: cx + sign * dx * xSpread * u,
        y: cy + dy * u,
        h: h * u,
        rz: sign * rz,
        ry: sign * ry,
        rx: 0,
        z: -Math.abs(k) * 34 * u,
        op,
        sx: 1,
        sy: 1,
        shadow: 1,
      };
    };

    const tick = (now) => {
      if (disposed) return;
      const dt = Math.min(64, Math.max(1, now - lastTime));
      lastTime = now;
      const st = animRef.current;

      // 1. Smooth scroll step
      if (st.scroll.active) {
        st.scroll.current += (st.scroll.target - st.scroll.current) * (1 - Math.exp(-dt / 120));
        window.scrollTo(0, st.scroll.current);
        if (Math.abs(st.scroll.target - st.scroll.current) < 0.5) {
          window.scrollTo(0, st.scroll.target);
          st.scroll.active = false;
        }
      }

      // 2. Hero pos tween
      if (st.posTween) {
        const tw = st.posTween;
        const rawT = clamp((now - tw.start) / tw.dur, 0, 1);
        st.pos = lerp(tw.from, tw.to, tw.ease(rawT));
        if (!tw.swapped && rawT >= 0.12) {
          tw.swapped = true;
          const nextFlav = mod5(tw.to);
          startColourReveal(nextFlav);
          triggerFlavourUI(nextFlav, tw.dir);
        }
        if (rawT >= 1) {
          st.pos = tw.to;
          st.posTween = null;
        }
      }

      // 3. Colour reveal mask
      if (st.reveal) {
        const rv = st.reveal;
        const t = clamp((now - rv.start) / rv.dur, 0, 1);
        const r = rv.R * easeGlide(t);
        const f = Math.max(60, 0.35 * r);
        const revEl = revealRef.current;
        if (revEl) {
          const grad = `radial-gradient(circle at ${rv.cx}px ${rv.cy}px, #000 ${Math.max(0, r - f).toFixed(1)}px, transparent ${r.toFixed(1)}px)`;
          revEl.style.maskImage = grad;
          revEl.style.webkitMaskImage = grad;
        }
        if (t >= 1) {
          document.documentElement.style.setProperty('--flav', rv.color);
          st.pendingFlavColor = rv.color;
          if (revEl) {
            revEl.style.setProperty('--rv', 'transparent');
            revEl.style.maskImage = '';
            revEl.style.webkitMaskImage = '';
            revEl.style.clipPath = 'circle(0 at 50% 50%)';
          }
          st.reveal = null;
        }
      }

      // 4. Autoplay check (every 3200ms of no interaction)
      if (
        st.heroEntered &&
        st.autoplay &&
        !st.drag.active &&
        !st.posTween &&
        !document.hidden &&
        now - st.lastInteraction >= 3200
      ) {
        const heroEl = heroRef.current;
        if (heroEl) {
          const r = heroEl.getBoundingClientRect();
          const visH = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
          if (visH >= r.height * 0.6) {
            goTo(st.target + 1);
          }
        }
      }

      // 5. Layout metrics & Section rects
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const heroEl = heroRef.current;
      const heroH = heroEl ? heroEl.clientHeight || vh : vh;
      const isPhone = vw < 820;
      const u = isPhone ? Math.min(vw / 560, heroH / 980) : Math.min(vw / 1440, vh / 900);
      const cx = vw / 2;
      const cy = isPhone ? heroH * 0.4 : heroH / 2 - 78 * u;
      const xSpread = isPhone ? 1.02 : 1;

      const insideEl = insideRef.current;
      const shopEl = shopRef.current;
      const rangeEl = rangeRef.current;

      const insideRect = insideEl ? insideEl.getBoundingClientRect() : new DOMRect(0, vh, vw, vh * 5);
      const shopRect = shopEl ? shopEl.getBoundingClientRect() : new DOMRect(0, vh * 6, vw, vh);
      const rangeRect = rangeEl ? rangeEl.getBoundingClientRect() : new DOMRect(0, vh * 7, vw, vh);

      // Update nav active link & theme
      let nextNav = 'flavors';
      const cut = vh * 0.35;
      if (rangeRect.top <= cut) nextNav = 'range';
      else if (shopRect.top <= cut) nextNav = 'shop';
      else if (insideRect.top <= cut) nextNav = 'inside';
      setNavActive((prev) => (prev === nextNav ? prev : nextNav));

      let nextTheme = 'hero';
      const navCut = 48;
      if (rangeRect.top <= navCut) nextTheme = 'dark';
      else if (shopRect.top <= navCut) nextTheme = 'light';
      setNavTheme((prev) => (prev === nextTheme ? prev : nextTheme));

      // Section 2 fixed front layer & scroll mapping
      const inFrontEl = inFrontRef.current;
      if (inFrontEl) {
        const visible = insideRect.bottom > 0 && insideRect.top < vh;
        if (visible) {
          inFrontEl.classList.add('vis');
          const pinY = insideRect.top > 0 ? insideRect.top : insideRect.bottom < vh ? insideRect.bottom - vh : 0;
          inFrontEl.style.transform = `translateY(${pinY}px)`;
        } else {
          inFrontEl.classList.remove('vis');
        }
      }

      const p = clamp(-insideRect.top / Math.max(1, insideRect.height - vh), 0, 1);
      const step = Math.floor(Math.min(p, 0.759) / 0.19);
      const q = clamp((p - 0.76) / 0.24, 0, 1);

      // Trigger step flip on step change
      if (step !== st.flip.step) {
        const prevStep = st.flip.step;
        st.flip.step = step;
        setInsideStep(step);
        const targetRy = INSIDE_STEPS[step].ry;

        if (reducedMotion) {
          st.flip.ry = targetRy;
          st.flip.tweening = false;
          setDispInsideStep(step);
        } else {
          const halfTurns = clamp(Math.abs(targetRy - st.flip.ry) / 180, 0.4, 2);
          const dur = halfTurns * 720;
          st.flip.from = st.flip.ry;
          st.flip.to = targetRy;
          st.flip.start = now;
          st.flip.dur = dur;
          st.flip.tweening = true;
          st.flip.swapped = false;

          // Crossfade text at 38% of min(dur, 720)
          const swapAt = 0.38 * Math.min(dur, 720);
          window.setTimeout(() => {
            if (st.flip.step !== step && prevStep !== step) return;
            const els = [inHeadRef.current, inNumRef.current, inCapRef.current];
            const outAnims = els.map((el) =>
              el
                ? el.animate(
                    [
                      { translate: '0 0', opacity: 1 },
                      { translate: '0 -10px', opacity: 0 },
                    ],
                    { duration: 240, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' },
                  )
                : null,
            );
            window.setTimeout(() => {
              setDispInsideStep(step);
              els.forEach((el, idx) => {
                outAnims[idx]?.cancel();
                if (!el) return;
                el.animate(
                  [
                    { translate: '0 14px', opacity: 0 },
                    { translate: '0 0', opacity: 1 },
                  ],
                  { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
                );
              });
            }, 40);
          }, swapAt);
        }
      }

      if (st.flip.tweening) {
        const tFlip = clamp((now - st.flip.start) / st.flip.dur, 0, 1);
        const easeSine = -(Math.cos(Math.PI * tFlip) - 1) / 2;
        st.flip.ry = lerp(st.flip.from, st.flip.to, easeSine);
        if (tFlip >= 1) {
          st.flip.ry = st.flip.to;
          st.flip.tweening = false;
        }
      }

      // Storm visuals (q from 0 to 1)
      const frameFade = 1 - clamp(4 * q, 0, 1);
      if (inFrontFrameRef.current) inFrontFrameRef.current.style.opacity = `${frameFade}`;
      if (inNumRef.current) inNumRef.current.style.opacity = `${frameFade}`;
      if (inDarkRef.current) inDarkRef.current.style.opacity = `${clamp(3.5 * q, 0, 1) * 0.42}`;

      const stormR = 0.55 * Math.hypot(vw, vh);
      const stormBaseSize = 0.085 * Math.min(vw, vh);
      const stormVisible = q > 0 && q < 1 && !reducedMotion;

      stormRefs.current.forEach((el, i) => {
        if (!el) return;
        if (!stormVisible) {
          el.style.opacity = '0';
          return;
        }
        const seed = stormSeeds[i];
        const s = clamp((q - 0.45 * seed.phase) / 0.55, 0, 1);
        if (s <= 0 || s >= 1) {
          el.style.opacity = '0';
          return;
        }
        const rad = (0.06 + Math.pow(s, 1.5) * 0.95) * stormR;
        const px = vw / 2 + Math.cos(seed.angle) * rad;
        const py = vh / 2 + Math.sin(seed.angle) * rad * 0.8;
        const sc = (0.2 + 1.7 * s) * seed.sizeFactor;
        const rot = seed.spin * s;
        const op = Math.sin(Math.PI * s) * clamp(5 * q, 0, 1) * clamp(6 * (1 - q), 0, 1);

        el.style.width = `${stormBaseSize}px`;
        el.style.height = `${stormBaseSize}px`;
        el.style.opacity = `${op}`;
        el.style.transform = `translate3d(${px - stormBaseSize / 2}px, ${py - stormBaseSize / 2}px, 0) scale(${sc}) rotate(${rot}deg)`;
      });

      // 6. Compute Traveller transitions p1 & p3
      const p1 = clamp(1 - insideRect.top / vh, 0, 1);
      const p3 = clamp((vh - shopRect.top) / (0.7 * vh), 0, 1);
      const otherFade = 1 - clamp(1.6 * p1, 0, 1);

      if (isPhone && p3 > 0 && !st.phoneSnapped) {
        st.phoneSnapped = true;
        const liveCard = cardRefs.current[st.activeFlavour];
        const strip = cardsRef.current;
        if (liveCard && strip) {
          const targetScroll = liveCard.offsetLeft - (strip.clientWidth - liveCard.clientWidth) / 2;
          strip.scrollTo({ left: targetScroll, behavior: reducedMotion ? 'auto' : 'smooth' });
        }
      } else if (p3 === 0) {
        st.phoneSnapped = false;
      }

      // 7. Render Hero Pool Bars (11 bars around floor(pos))
      const jT = Math.round(st.target);
      const baseJ = Math.floor(st.pos) - 5;

      for (let i = 0; i < 11; i++) {
        const j = baseJ + i;
        if (j === jT) {
          engine.hidePoolBar(i);
          continue;
        }
        const k = j - st.pos;
        const barState = evalArcSlot(k, cx, cy, u, xSpread);
        if (!reducedMotion) {
          const b = Math.sin((now / 4600) * Math.PI * 2 + 1.37 * j);
          barState.y -= (0.5 * b + 0.5) * 9 * u;
          barState.rz += 0.4 * b;
        }
        barState.op *= otherFade;
        engine.setPoolBar(i, mod5(j), barState, k);
      }

      // 8. Traveller Anchor A, B, C
      const travFlav = mod5(jT);
      const kTrav = jT - st.pos;
      const stateA = evalArcSlot(kTrav, cx, cy, u, xSpread);
      if (!reducedMotion) {
        const b = Math.sin((now / 4600) * Math.PI * 2 + 1.37 * jT);
        stateA.y -= (0.5 * b + 0.5) * 9 * u;
        stateA.rz += 0.4 * b;
      }

      const stormSpin = reducedMotion ? 0 : 720 * q;
      const inBarRect = inBarRef.current
        ? inBarRef.current.getBoundingClientRect()
        : new DOMRect(vw / 2 - 100, vh / 2 - 200, 200, 400);
      const bobY = reducedMotion ? 0 : Math.sin((now / 2600) * Math.PI * 2) * 6;
      const stateB = {
        x: inBarRect.left + inBarRect.width / 2,
        y: inBarRect.top + inBarRect.height / 2 + bobY,
        h: inBarRect.height,
        rz: 14,
        ry: st.flip.ry + stormSpin,
        rx: 0,
        z: 0,
        op: 1,
        sx: 1,
        sy: 1,
        shadow: 1,
      };

      const livePkEl = pkRefs.current[travFlav];
      const livePkRect = livePkEl
        ? livePkEl.getBoundingClientRect()
        : new DOMRect(vw / 2 - 60, vh / 2 - 120, 120, 250);
      const tilt = st.cardTilt[travFlav] || { x: 0, y: 0 };

      let pokeSx = 1;
      let pokeSy = 1;
      if (st.poke.flavour === travFlav) {
        const pt = (now - st.poke.start) / 500;
        if (pt >= 1) {
          st.poke.flavour = -1;
        } else if (pt < 0.3) {
          const f = pt / 0.3;
          pokeSx = lerp(1, 1.06, f);
          pokeSy = lerp(1, 0.93, f);
        } else if (pt < 0.6) {
          const f = (pt - 0.3) / 0.3;
          pokeSx = lerp(1.06, 0.97, f);
          pokeSy = lerp(0.93, 1.04, f);
        } else {
          const f = (pt - 0.6) / 0.4;
          pokeSx = lerp(0.97, 1, f);
          pokeSy = lerp(1.04, 1, f);
        }
      }

      const stateC = {
        x: livePkRect.left + livePkRect.width / 2,
        y: livePkRect.top + livePkRect.height / 2,
        h: livePkRect.height,
        rz: 0,
        ry: Math.round((st.flip.ry + stormSpin) / 360) * 360 + tilt.x * 14,
        rx: -tilt.y * 14,
        z: 30,
        op: 1,
        sx: pokeSx,
        sy: pokeSy,
        shadow: 0.7,
      };

      let finalTrav = { ...stateA };
      if (p1 > 0) {
        const e1 = easeInOutQuad(p1);
        finalTrav = {
          x: lerp(finalTrav.x, stateB.x, e1),
          y: lerp(finalTrav.y, stateB.y, e1),
          h: lerp(finalTrav.h, stateB.h, e1),
          rz: lerp(finalTrav.rz, stateB.rz, e1),
          ry: lerp(finalTrav.ry, stateB.ry, e1),
          rx: lerp(finalTrav.rx, stateB.rx, e1),
          z: lerp(finalTrav.z, stateB.z, e1),
          op: lerp(finalTrav.op, stateB.op, e1),
          sx: lerp(finalTrav.sx, stateB.sx, e1),
          sy: lerp(finalTrav.sy, stateB.sy, e1),
          shadow: lerp(finalTrav.shadow, stateB.shadow, e1),
        };
      }
      if (p3 > 0) {
        const e3 = easeInOutQuad(p3);
        finalTrav = {
          x: lerp(finalTrav.x, stateC.x, e3),
          y: lerp(finalTrav.y, stateC.y, e3),
          h: lerp(finalTrav.h, stateC.h, e3),
          rz: lerp(finalTrav.rz, stateC.rz, e3),
          ry: lerp(finalTrav.ry, stateC.ry, e3),
          rx: lerp(finalTrav.rx, stateC.rx, e3),
          z: lerp(finalTrav.z, stateC.z, e3),
          op: lerp(finalTrav.op, stateC.op, e3),
          sx: lerp(finalTrav.sx, stateC.sx, e3),
          sy: lerp(finalTrav.sy, stateC.sy, e3),
          shadow: lerp(finalTrav.shadow, stateC.shadow, e3),
        };
      }

      engine.setTraveller(travFlav, finalTrav, p1 < 0.5 ? kTrav : null);
      engine.render();

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', syncAllSizes);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', stopSmoothScroll);
      engine.dispose();
    };
  }, [computeMetrics, fitTitleSize, goTo, reducedMotion, startColourReveal, stormSeeds, triggerFlavourUI, updatePillHighlight]);

  // IntersectionObservers for Shop (18%), Range headline + auto-fill (30%)
  useEffect(() => {
    const shopEl = shopRef.current;
    const rangeEl = rangeRef.current;

    const obsShop = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setShopInView(true);
            obsShop.disconnect();
          }
        }
      },
      { threshold: 0.18 },
    );

    const obsRange = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setRangeInView(true);
            const st = animRef.current;
            if (!st.packTouched && !st.packAutoFilled) {
              st.packAutoFilled = true;
              const base = st.activeFlavour;
              const f0 = base;
              const f1 = (base + 1) % 5;
              const f2 = (base + 2) % 5;
              window.setTimeout(() => {
                if (animRef.current.packTouched) return;
                setSlots([f0, null, null]);
                setGlowColor(hexWithAlpha(FLAVOURS[f0].color, 0.72));
                if (!reducedMotion) {
                  glowRef.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 600, easing: 'cubic-bezier(0.22,0.8,0.24,1)' });
                }
              }, 250);
              window.setTimeout(() => {
                if (animRef.current.packTouched) return;
                setSlots([f0, f1, null]);
                setGlowColor(hexWithAlpha(FLAVOURS[f1].color, 0.72));
                if (!reducedMotion) {
                  glowRef.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 600, easing: 'cubic-bezier(0.22,0.8,0.24,1)' });
                }
              }, 410);
              window.setTimeout(() => {
                if (animRef.current.packTouched) return;
                setSlots([f0, f1, f2]);
                setGlowColor(hexWithAlpha(FLAVOURS[f2].color, 0.72));
                if (!reducedMotion) {
                  glowRef.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 600, easing: 'cubic-bezier(0.22,0.8,0.24,1)' });
                }
              }, 570);
            }
            obsRange.disconnect();
          }
        }
      },
      { threshold: 0.3 },
    );

    if (shopEl) obsShop.observe(shopEl);
    if (rangeEl) obsRange.observe(rangeEl);

    return () => {
      obsShop.disconnect();
      obsRange.disconnect();
    };
  }, [reducedMotion]);

  // Arc Pointer Events (drag + tap raycast + hover cursor)
  const onArcPointerDown = (e) => {
    if (e.button !== 0) return;
    const st = animRef.current;
    st.lastInteraction = performance.now();
    st.drag.down = true;
    st.drag.active = false;
    st.drag.pointerId = e.pointerId;
    st.drag.startX = e.clientX;
    st.drag.pos0 = st.pos;
    st.drag.lastX = e.clientX;
    st.drag.lastT = performance.now();
    st.drag.vel = 0;
  };

  const onArcPointerMove = (e) => {
    const st = animRef.current;
    const { isPhone, u } = computeMetrics();
    const xSpread = isPhone ? 1.02 : 1;

    if (!st.drag.down) {
      if (e.pointerType === 'mouse' && engineRef.current && arcRef.current) {
        const hit = engineRef.current.raycastHero(e.clientX, e.clientY);
        arcRef.current.style.cursor = hit !== null ? 'pointer' : 'grab';
      }
      return;
    }

    st.lastInteraction = performance.now();
    const dx = e.clientX - st.drag.startX;

    if (!st.drag.active && Math.abs(dx) > 6) {
      st.drag.active = true;
      st.posTween = null;
      arcRef.current?.setPointerCapture(e.pointerId);
      document.body.classList.add('dragging');
    }

    if (st.drag.active) {
      const slotPx = 245 * u * xSpread;
      const now = performance.now();
      const dt = Math.max(1, now - st.drag.lastT);
      const stepDx = e.clientX - st.drag.lastX;
      const instVel = -stepDx / slotPx / dt;
      st.drag.vel = lerp(st.drag.vel, instVel, 0.4);
      st.drag.lastX = e.clientX;
      st.drag.lastT = now;
      st.pos = st.drag.pos0 - dx / slotPx;
    }
  };

  const finishDrag = (e, cancelled) => {
    const st = animRef.current;
    if (!st.drag.down) return;
    st.drag.down = false;

    if (st.drag.active) {
      st.drag.active = false;
      try {
        arcRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      document.body.classList.remove('dragging');

      if (cancelled && Math.abs(st.pos - Math.round(st.pos)) <= 0.02) {
        st.pos = Math.round(st.pos);
        st.target = st.pos;
        return;
      }

      const to = Math.round(st.pos + clamp(st.drag.vel * 220, -2, 2));
      const dur = Math.max(380, 650 * Math.min(1, Math.abs(to - st.pos) + 0.35));
      goTo(to, dur);
    } else if (!cancelled && engineRef.current) {
      const hitOffset = engineRef.current.raycastHero(e.clientX, e.clientY);
      if (hitOffset !== null && Math.round(hitOffset) !== 0) {
        goTo(st.target + Math.round(hitOffset));
      }
    }
  };

  // Fly-to-cart animation helper
  const flyBarsToCart = useCallback(
    (sourceEls, onAllLanded) => {
      if (reducedMotion || !basketChipRef.current) {
        onAllLanded();
        return;
      }

      const basketRect = basketChipRef.current.getBoundingClientRect();
      const bx = basketRect.left + basketRect.width / 2;
      const by = basketRect.top + basketRect.height / 2;

      const validEls = sourceEls.filter((el) => el !== null);
      if (validEls.length === 0) {
        onAllLanded();
        return;
      }

      let landedCount = 0;
      validEls.forEach((srcEl, idx) => {
        const rect = srcEl.getBoundingClientRect();
        const cs = window.getComputedStyle(srcEl);
        const clone = document.createElement('div');
        clone.style.position = 'fixed';
        clone.style.left = `${rect.left}px`;
        clone.style.top = `${rect.top}px`;
        clone.style.width = `${rect.width}px`;
        clone.style.height = `${rect.height}px`;
        clone.style.backgroundImage = cs.backgroundImage;
        clone.style.backgroundSize = cs.backgroundSize;
        clone.style.backgroundPosition = cs.backgroundPosition;
        clone.style.backgroundRepeat = 'no-repeat';
        clone.style.zIndex = '70';
        clone.style.pointerEvents = 'none';
        clone.style.filter = 'drop-shadow(0 10px 14px rgba(0,0,0,0.25))';
        clone.style.transformOrigin = 'center center';
        document.body.appendChild(clone);

        const sx = rect.left + rect.width / 2;
        const sy = rect.top + rect.height / 2;
        const dx = bx - sx;
        const dy = by - sy;
        const k = Math.min(0.2, 30 / Math.max(1, rect.height));
        const lift = Math.min(160, 0.35 * Math.abs(dy) + 60);

        const anim = clone.animate(
          [
            {
              transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
              opacity: 1,
            },
            {
              offset: 0.45,
              transform: `translate3d(${0.4 * dx}px, ${0.4 * dy - lift}px, 0) scale(${0.45 + k}) rotate(-10deg)`,
              opacity: 1,
            },
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${k}) rotate(-18deg)`,
              opacity: 0.15,
            },
          ],
          {
            duration: 900,
            delay: idx * 120,
            easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
            fill: 'forwards',
          },
        );

        anim.onfinish = () => {
          clone.remove();
          basketChipRef.current?.animate(
            [{ transform: 'scale(1)' }, { offset: 0.45, transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
            { duration: 320, easing: 'cubic-bezier(0.22,0.8,0.24,1)' },
          );
          landedCount++;
          if (landedCount === validEls.length) {
            onAllLanded();
          }
        };
      });
    },
    [reducedMotion],
  );

  const syncCartToServer = useCallback(
    (nextItems) => {
      if (user) {
        api.saveCart(nextItems).catch(() => {});
      }
    },
    [user],
  );

  // Add single bag from shop card
  const addBagToCart = (flavIdx, e) => {
    e.stopPropagation();
    const f = FLAVOURS[flavIdx];
    const pkEl = pkRefs.current[flavIdx];
    const dbProd =
      dbProducts.find((p) => p.flavourId === flavIdx && p.slug !== 'custom-3-pack' && p.status === 'active') ||
      dbProducts.find((p) => p.flavourId === flavIdx && p.status === 'active');

    flyBarsToCart([pkEl], () => {
      setCartItems((prev) => {
        const key = `bag-${flavIdx}`;
        const existing = prev.find((it) => it.itemId === key);
        const next = existing
          ? prev.map((it) => (it.itemId === key ? { ...it, qty: it.qty + 1 } : it))
          : [
              ...prev,
              {
                itemId: key,
                productId: dbProd?._id || `flavour-${flavIdx}`,
                flavourId: flavIdx,
                kind: 'single',
                name: dbProd?.name || `${f.name} Bag`,
                sub: 'Single bar · 50 g',
                variantLabel: dbProd?.variants?.[0]?.label || 'Single Bar (50 g)',
                price: dbProd?.price ?? 2.99,
                color: f.color,
                qty: 1,
              },
            ];
        syncCartToServer(next);
        return next;
      });
      requestAnimationFrame(() => {
        if (!reducedMotion) {
          badgeRef.current?.animate(
            [{ transform: 'scale(0)' }, { offset: 0.6, transform: 'scale(1.5)' }, { transform: 'scale(1)' }],
            { duration: 350, easing: 'cubic-bezier(0.22,0.8,0.24,1)' },
          );
        }
      });
    });
  };

  // Poke card bar squash
  const pokeCardBar = (flavIdx) => {
    if (flavIdx === animRef.current.activeFlavour) {
      animRef.current.poke = { flavour: flavIdx, start: performance.now() };
      return;
    }
    const pkEl = pkRefs.current[flavIdx];
    if (!pkEl || reducedMotion) return;
    pkEl.animate(
      [
        { transform: 'translateX(-50%) translateZ(30px) scale(1, 1)' },
        { offset: 0.3, transform: 'translateX(-50%) translateZ(30px) scale(1.06, 0.93)' },
        { offset: 0.6, transform: 'translateX(-50%) translateZ(30px) scale(0.97, 1.04)' },
        { transform: 'translateX(-50%) translateZ(30px) scale(1, 1)' },
      ],
      { duration: 500, easing: 'ease-out' },
    );
  };

  // Card hover tilt
  const handleCardPointerMove = (flavIdx, e) => {
    if (e.pointerType !== 'mouse') return;
    const card = cardRefs.current[flavIdx];
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    animRef.current.cardTilt[flavIdx] = { x, y };
    card.classList.add('tilting');
    card.style.transform = `translateY(-8px) rotateX(${(-y * 12).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
  };

  const handleCardPointerLeave = (flavIdx) => {
    const card = cardRefs.current[flavIdx];
    animRef.current.cardTilt[flavIdx] = { x: 0, y: 0 };
    if (!card) return;
    card.classList.remove('tilting', 'pressing');
    card.style.transform = '';
  };

  // Builder actions
  const handleThumbClick = (flavIdx) => {
    animRef.current.packTouched = true;
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx === -1) return;
    const next = [...slots];
    next[emptyIdx] = flavIdx;
    setSlots(next);
    setGlowColor(hexWithAlpha(FLAVOURS[flavIdx].color, 0.72));
    if (!reducedMotion) {
      glowRef.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 600, easing: 'cubic-bezier(0.22,0.8,0.24,1)' });
    }
  };

  const handleSlotRemove = (slotIdx) => {
    animRef.current.packTouched = true;
    if (slots[slotIdx] === null) return;
    const next = [...slots];
    next[slotIdx] = null;
    setSlots(next);
    if (!reducedMotion) {
      glowRef.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 600, easing: 'cubic-bezier(0.22,0.8,0.24,1)' });
    }
  };

  const filledCount = slots.filter((s) => s !== null).length;
  const remainingCount = 3 - filledCount;

  const handleBuyPack = () => {
    if (remainingCount > 0 || buyAdded) return;
    animRef.current.packTouched = true;
    const chosen = slots.filter((s) => s !== null);
    const labelNames = chosen.map((i) => FLAVOURS[i].name).join(' · ');
    const srcEls = [slotBarRefs.current[0], slotBarRefs.current[1], slotBarRefs.current[2]];
    const packProd = dbProducts.find((p) => p.slug === 'custom-3-pack');

    flyBarsToCart(srcEls, () => {
      setCartItems((prev) => {
        const key = `pack-${chosen.join('-')}`;
        const existing = prev.find((it) => it.itemId === key);
        const next = existing
          ? prev.map((it) => (it.itemId === key ? { ...it, qty: it.qty + 1 } : it))
          : [
              ...prev,
              {
                itemId: key,
                productId: packProd?._id || 'custom-3-pack',
                flavourId: chosen[0],
                kind: 'pack',
                name: 'Custom 3-Pack',
                sub: labelNames,
                variantLabel: packProd?.variants?.[0]?.label || 'Custom 3-Pack Box',
                packFlavours: chosen,
                price: packProd?.price ?? 7.48,
                color: FLAVOURS[chosen[0]].color,
                qty: 1,
              },
            ];
        syncCartToServer(next);
        return next;
      });
      requestAnimationFrame(() => {
        if (!reducedMotion) {
          badgeRef.current?.animate(
            [{ transform: 'scale(0)' }, { offset: 0.6, transform: 'scale(1.5)' }, { transform: 'scale(1)' }],
            { duration: 350, easing: 'cubic-bezier(0.22,0.8,0.24,1)' },
          );
        }
      });
    });

    window.setTimeout(() => {
      setSlots([null, null, null]);
      setBuyAdded(true);
      window.setTimeout(() => {
        setBuyAdded(false);
      }, 1600);
    }, 60);
  };

  const addProductFromModal = (product, variantLabel, unitPrice) => {
    const key = `prod-${product._id}-${variantLabel}`;
    setCartItems((prev) => {
      const existing = prev.find((it) => it.itemId === key);
      const next = existing
        ? prev.map((it) => (it.itemId === key ? { ...it, qty: it.qty + 1 } : it))
        : [
            ...prev,
            {
              itemId: key,
              productId: product._id,
              flavourId: product.flavourId,
              kind: product.slug === 'custom-3-pack' ? 'pack' : 'single',
              name: product.name,
              sub: variantLabel,
              variantLabel,
              price: unitPrice,
              color: product.color || '#ab9ac4',
              qty: 1,
            },
          ];
      syncCartToServer(next);
      return next;
    });
    if (!reducedMotion) {
      badgeRef.current?.animate(
        [{ transform: 'scale(0)' }, { offset: 0.6, transform: 'scale(1.5)' }, { transform: 'scale(1)' }],
        { duration: 350, easing: 'cubic-bezier(0.22,0.8,0.24,1)' },
      );
    }
  };

  const updateCartQty = (itemId, delta) => {
    setCartItems((prev) => {
      const next = prev
        .map((it) => (it.itemId === itemId ? { ...it, qty: it.qty + delta } : it))
        .filter((it) => it.qty > 0);
      syncCartToServer(next);
      return next;
    });
  };

  const removeCartItem = (itemId) => {
    setCartItems((prev) => {
      const next = prev.filter((it) => it.itemId !== itemId);
      syncCartToServer(next);
      return next;
    });
  };

  const handleToggleWishlist = async (productId) => {
    if (!user) {
      setAuthInitialMode('login');
      setAuthOpen(true);
      return;
    }
    try {
      const res = await api.toggleWishlist(productId);
      setWishlistIds(res.productIds);
    } catch {
      // ignore
    }
  };

  const handleAuthenticated = async (_token, nextUser) => {
    setUser(nextUser);
    setAuthOpen(false);
    try {
      const [serverCartRes, wishRes] = await Promise.all([api.getCart(), api.getWishlist()]);
      setWishlistIds(wishRes.productIds);
      const mergedMap = new Map();
      for (const it of serverCartRes.items) mergedMap.set(it.itemId, it);
      for (const localIt of cartItems) {
        const existing = mergedMap.get(localIt.itemId);
        if (existing) {
          mergedMap.set(localIt.itemId, { ...existing, qty: Math.min(99, existing.qty + localIt.qty) });
        } else {
          mergedMap.set(localIt.itemId, localIt);
        }
      }
      const merged = Array.from(mergedMap.values());
      setCartItems(merged);
      if (merged.length > 0) {
        await api.saveCart(merged);
      }
    } catch {
      // ignore initial sync error
    }
    if (nextUser.role === 'admin') {
      setAdminOpen(true);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setWishlistIds([]);
    setAccountOpen(false);
    setAdminOpen(false);
  };

  const handleOrderPlaced = () => {
    setCartItems([]);
    reloadProducts();
  };

  const scrollToSection = (id, e) => {
    if (e) e.preventDefault();
    animRef.current.scroll.active = false;
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const scrollToInsideStep = (stepIdx) => {
    const insideEl = insideRef.current;
    if (!insideEl) return;
    animRef.current.scroll.active = false;
    const top = insideEl.offsetTop;
    const travel = insideEl.offsetHeight - window.innerHeight;
    const targetY = top + (stepIdx * 0.19 + 0.095) * travel;
    window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const totalCartCount = cartItems.reduce((sum, it) => sum + it.qty, 0);
  const totalCartPrice = cartItems.reduce((sum, it) => sum + it.price * it.qty, 0);

  const dispFlavourObj = FLAVOURS[dispInsideFlavour];
  const insideHeadLines =
    dispInsideStep === 3 ? dispFlavourObj.name.toUpperCase().split(' ') : INSIDE_STEPS[dispInsideStep].head;
  const insideLongWord = dispInsideStep === 3 && insideHeadLines.some((w) => w.length > 9);

  const titleWords = FLAVOURS[titleFlavour].name.toUpperCase().split(' ');

  return (
    <>
      {/* INTRO OVERLAY */}
      {introPhase !== 'done' && (
        <div id="intro" className={`${introPhase === 'stamp' ? 'cream' : ''} ${introFading ? 'out' : ''}`}>
          {introPhase === 'video' && (
            <>
              <video
                ref={videoRef}
                className="intro-vid"
                src={INTRO_VIDEO_URL}
                muted
                playsInline
                preload="auto"
              />
              <button type="button" className="skip-pill" onClick={enterHero}>
                Skip intro
              </button>
            </>
          )}
          {introPhase === 'stamp' && (
            <div className="intro-stamp pop">
              <StrideMark className="intro-stamp-mark" />
              <span className="intro-stamp-word">STRIDE</span>
            </div>
          )}
        </div>
      )}

      {/* NAVIGATION */}
      <nav
        className={`nav ${heroEntered ? 'entered' : ''} ${navTheme === 'light' ? 'light' : navTheme === 'dark' ? 'dark' : ''}`}
        aria-label="Primary"
      >
        <a href="#flavors" className="brand" onClick={(e) => scrollToSection('flavors', e)}>
          <StrideMark className="brand-mark" />
          <span className="brand-word">STRIDE</span>
        </a>

        <div className="pill" ref={pillRef}>
          <div className="pill-hl" ref={pillHlRef} />
          {['flavors', 'inside', 'shop', 'range'].map((sec, idx) => (
            <a
              key={sec}
              ref={(el) => {
                pillLinkRefs.current[idx] = el;
              }}
              href={`#${sec}`}
              className={`pill-link ${navActive === sec ? 'active' : ''}`}
              onClick={(e) => scrollToSection(sec, e)}
            >
              {sec.charAt(0).toUpperCase() + sec.slice(1)}
            </a>
          ))}
        </div>

        <div className="nav-right">
          <button
            type="button"
            className="chip off-chip"
            onClick={() => scrollToSection('range')}
          >
            % OFF
          </button>

          <button
            ref={basketChipRef}
            type="button"
            className="chip cart-chip"
            aria-label={`Open cart, ${totalCartCount} items`}
            onClick={() => setCartOpen(true)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            {totalCartCount > 0 && (
              <span ref={badgeRef} className="cart-badge">
                {totalCartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="dibs"
            onClick={() => {
              if (user) {
                setAccountTab('orders');
                setAccountOpen(true);
              } else {
                setAuthInitialMode('login');
                setAuthOpen(true);
              }
            }}
          >
            {user ? user.name.split(' ')[0] : 'Sign In'}
          </button>
        </div>
      </nav>

      {/* SECTION 1: HERO CAROUSEL */}
      <section id="flavors" ref={heroRef}>
        <div className="reveal" ref={revealRef} />
        <div className={`rings ${heroEntered ? 'entered' : ''}`} />

        <div className="bits" aria-hidden="true">
          {HERO_BITS.map((b, idx) => {
            const box = BITS[b.bit];
            const spr = spriteStyle(box, 0);
            return (
              <div
                key={idx}
                ref={(el) => {
                  bitsRefs.current[idx] = el;
                }}
                className={`bit spr ${b.hidePhone ? 'bit-hide-phone' : ''}`}
                style={{
                  left: `${b.x * 100}%`,
                  top: `${b.y * 100}%`,
                  width: `calc(${b.size} * var(--u) * var(--bit-scale, 1))`,
                  height: `calc(${b.size} * var(--u) * var(--bit-scale, 1))`,
                  transform: `translate(-50%, -50%) rotate(${b.rot}deg)`,
                  ...spr,
                }}
              />
            );
          })}
        </div>

        <div
          ref={arcRef}
          className="arc"
          onPointerDown={onArcPointerDown}
          onPointerMove={onArcPointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
        />

        <button
          id="play"
          type="button"
          className={heroEntered ? 'entered' : ''}
          aria-label="Next flavour"
          onClick={() => goTo(animRef.current.target + 1)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        </button>

        <h1
          id="title"
          ref={titleRef}
          className="disp"
          aria-live="polite"
          style={titleFontSize ? { fontSize: `${titleFontSize}px` } : undefined}
        >
          {titleWords.map((word, wIdx) => (
            <span key={`${titleFlavour}-w-${wIdx}`} className="title-word">
              {word.split('').map((ch, cIdx) => (
                <span key={`${titleFlavour}-c-${wIdx}-${cIdx}`} className="title-char-wrap">
                  <span className="title-char">{ch}</span>
                </span>
              ))}
            </span>
          ))}
        </h1>

        <div id="count" ref={countRef} className={`disp ${heroEntered ? 'entered' : ''}`} aria-hidden="true">
          {countText}
        </div>

        <button
          id="auto"
          type="button"
          className={heroEntered ? 'entered' : ''}
          aria-pressed={autoplay}
          onClick={() => {
            const next = !autoplay;
            setAutoplay(next);
            animRef.current.autoplay = next;
            animRef.current.lastInteraction = performance.now();
          }}
        >
          <span className="auto-ring">
            {autoplay ? (
              <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff">
                <rect x="2.2" y="1.5" width="2.5" height="9" rx="1" />
                <rect x="7.3" y="1.5" width="2.5" height="9" rx="1" />
              </svg>
            ) : (
              <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff">
                <path d="M3 2.2v7.6a.6.6 0 0 0 .9.5l6.2-3.8a.6.6 0 0 0 0-1L3.9 1.7a.6.6 0 0 0-.9.5Z" />
              </svg>
            )}
          </span>
          <span className="auto-lbl">Autoplay</span>
        </button>
      </section>

      {/* SECTION 2: INSIDE (PINNED) */}
      <section id="inside" ref={insideRef}>
        <div className="pin">
          <div className="in-dark" ref={inDarkRef} />
          <div className="in-frame" ref={inBackFrameRef}>
            <div className="in-num disp" ref={inNumRef} aria-hidden="true">
              {INSIDE_STEPS[dispInsideStep].num}
            </div>
            <div id="inBar" ref={inBarRef} />
          </div>
        </div>
      </section>

      {/* SECTION 2 FRONT LAYER (ABOVE CANVAS) */}
      <div id="inFront" ref={inFrontRef}>
        <div className="in-storm" aria-hidden="true">
          {stormSeeds.map((seed, idx) => {
            const bitIdx = seed.useActiveBit ? FLAVOURS[activeFlavour].bit : seed.fallbackBit;
            const spr = spriteStyle(BITS[bitIdx], 0);
            return (
              <div
                key={idx}
                ref={(el) => {
                  stormRefs.current[idx] = el;
                }}
                className="storm-piece spr"
                style={{ opacity: 0, ...spr }}
              />
            );
          })}
        </div>

        <div className="in-frame" ref={inFrontFrameRef}>
          <h2
            ref={inHeadRef}
            className={`in-head disp ${insideLongWord ? 'in-head-sm' : ''}`}
          >
            {insideHeadLines.map((ln, idx) => (
              <React.Fragment key={idx}>
                {ln}
                {idx < insideHeadLines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </h2>

          <div className="in-icons" role="tablist" aria-label="Inside steps">
            {[0, 1, 2, 3].map((stepIdx) => (
              <button
                key={stepIdx}
                type="button"
                role="tab"
                aria-selected={insideStep === stepIdx}
                aria-label={`Step 0${stepIdx + 1}`}
                className={`in-ico ${insideStep === stepIdx ? 'active' : ''}`}
                onClick={() => scrollToInsideStep(stepIdx)}
              >
                <StepIcon idx={stepIdx} />
              </button>
            ))}
          </div>

          <p className="in-cap" ref={inCapRef}>
            {INSIDE_STEPS[dispInsideStep].cap.map((ln, idx) => (
              <React.Fragment key={idx}>
                {ln}
                {idx < INSIDE_STEPS[dispInsideStep].cap.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        </div>
      </div>

      {/* SECTION 3: GRAB A BAG */}
      <section id="shop" ref={shopRef} className={shopInView ? 'in-view' : ''}>
        <h2 className="shop-head disp">
          <span className="reveal-line">
            <span>GRAB</span>
          </span>
          <span className="reveal-line">
            <span>A BAG</span>
          </span>
        </h2>

        <p className="shop-cap">
          Five bold flavours. Same
          <br />
          real ingredients. Pick your
          <br />
          favourite (or try them all).
        </p>

        <div className="cards" ref={cardsRef}>
          {FLAVOURS.map((f, idx) => {
            const spr = spriteStyle(f.box, 4);
            const isLive = idx === activeFlavour;
            return (
              <div
                key={f.id}
                className="card-wrap"
                style={{ transitionDelay: `${idx * 80}ms` }}
              >
                <div
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  className={`card ${isLive ? 'live' : ''}`}
                  style={{ backgroundColor: f.color }}
                  onPointerMove={(e) => handleCardPointerMove(idx, e)}
                  onPointerLeave={() => handleCardPointerLeave(idx)}
                  onPointerDown={() => cardRefs.current[idx]?.classList.add('pressing')}
                  onPointerUp={() => cardRefs.current[idx]?.classList.remove('pressing')}
                  onClick={() => pokeCardBar(idx)}
                >
                  <h3 className="card-name disp">
                    {f.lines.map((ln, lIdx) => (
                      <React.Fragment key={lIdx}>
                        {ln}
                        {lIdx < f.lines.length - 1 && <br />}
                      </React.Fragment>
                    ))}
                  </h3>

                  <div
                    ref={(el) => {
                      pkRefs.current[idx] = el;
                    }}
                    className="pk spr"
                    style={spr}
                  />

                  <button
                    type="button"
                    className="add-btn"
                    aria-label={`Add a bag of ${f.name} to the cart`}
                    onClick={(e) => addBagToCart(idx, e)}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="shop-actions-bar">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="s-btn-sm" onClick={() => setCatalogueOpen(true)}>
              Full Catalogue, Variants &amp; Reviews
            </button>
            <button
              type="button"
              className="s-btn-outline"
              onClick={() => {
                if (user) {
                  setAccountTab('orders');
                  setAccountOpen(true);
                } else {
                  setAuthInitialMode('login');
                  setAuthOpen(true);
                }
              }}
            >
              {user ? 'My Orders & Billing Addresses' : 'Customer Sign In / Register'}
            </button>
          </div>
          <button
            type="button"
            className="s-btn-outline"
            onClick={() => {
              if (user?.role === 'admin') {
                setAdminOpen(true);
              } else {
                setAuthInitialMode('admin');
                setAuthOpen(true);
              }
            }}
          >
            Admin Dashboard
          </button>
        </div>
      </section>

      {/* SECTION 4: BUILD YOUR 3 PACK */}
      <section
        id="range"
        ref={rangeRef}
        className={rangeInView ? 'in-view' : ''}
        style={{ '--g': glowColor }}
      >
        <div className="range-left">
          <h2 className="range-head disp">
            <span className="reveal-line">
              <span>BUILD YOUR</span>
            </span>
            <span className="reveal-line">
              <span>
                <span className="three-box">3</span> PACK &amp;
              </span>
            </span>
            <span className="reveal-line">
              <span>SAVE $1.49</span>
            </span>
          </h2>
        </div>

        <div ref={glowRef} className="glow">
          <div className="slots">
            {[0, 1, 2].map((slotIdx) => {
              const flavIdx = slots[slotIdx];
              const isFilled = flavIdx !== null;
              return (
                <div key={slotIdx} className={`slot slot-${slotIdx} ${isFilled ? 'filled' : 'empty'}`}>
                  {isFilled && (
                    <div
                      ref={(el) => {
                        slotBarRefs.current[slotIdx] = el;
                      }}
                      className="slot-bar spr"
                      style={spriteStyle(FLAVOURS[flavIdx].box, 4)}
                    />
                  )}
                  <button
                    type="button"
                    className="slot-x"
                    aria-label={isFilled ? `Remove ${FLAVOURS[flavIdx].name} from slot ${slotIdx + 1}` : `Empty slot ${slotIdx + 1}`}
                    onClick={() => handleSlotRemove(slotIdx)}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="range-left">
          <div className="thumbs">
            {FLAVOURS.map((f, idx) => {
              const countInPack = slots.filter((s) => s === idx).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  className="thumb"
                  onClick={() => handleThumbClick(idx)}
                >
                  <div className="thumb-sq" style={{ backgroundColor: f.color }}>
                    <div className="thumb-spr spr" style={spriteStyle(f.box, 4)} />
                  </div>
                  <span className="thumb-lbl">{f.name}</span>
                  <span className={`thumb-ring ${countInPack > 0 ? 'has' : ''}`}>
                    {countInPack === 1 ? '✓' : countInPack > 1 ? countInPack : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            id="buy"
            type="button"
            className={buyAdded ? 'added' : ''}
            disabled={!buyAdded && remainingCount > 0}
            onClick={handleBuyPack}
          >
            {buyAdded ? (
              <span>Added to cart</span>
            ) : remainingCount > 0 ? (
              <span>Pick {remainingCount} more</span>
            ) : (
              <>
                <span>Add 3-pack to cart</span>
                <span className="buy-price">$7.48</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* CART DRAWER */}
      {cartOpen && (
        <div className="cart-backdrop" onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" aria-label="Your basket" onClick={(e) => e.stopPropagation()}>
            <div style={{ overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 className="disp" style={{ margin: 0, fontSize: 32 }}>
                  YOUR BAG
                </h2>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close bag"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 999,
                    border: '1.5px solid rgba(28,26,31,0.2)',
                    background: 'transparent',
                    color: 'var(--ink)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {cartItems.length === 0 ? (
                <p className="mono" style={{ fontSize: 13, opacity: 0.7, lineHeight: 1.6 }}>
                  Your bag is empty. Pick a flavour in the shop, browse the catalogue, or build a 3-pack below.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {cartItems.map((it) => (
                    <div
                      key={it.itemId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        paddingBottom: 14,
                        borderBottom: '1px solid rgba(28,26,31,0.1)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 999,
                            backgroundColor: it.color,
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>{it.name}</div>
                          <div className="mono" style={{ fontSize: 11, opacity: 0.68 }}>
                            {it.sub || it.variantLabel}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          className="cart-qty-btn"
                          aria-label={`Decrease quantity of ${it.name}`}
                          onClick={() => updateCartQty(it.itemId, -1)}
                        >
                          −
                        </button>
                        <span className="mono" style={{ fontSize: 12, minWidth: 16, textAlign: 'center' }}>
                          {it.qty}
                        </span>
                        <button
                          type="button"
                          className="cart-qty-btn"
                          aria-label={`Increase quantity of ${it.name}`}
                          onClick={() => updateCartQty(it.itemId, 1)}
                        >
                          +
                        </button>
                        <span className="mono" style={{ fontSize: 13, fontWeight: 500, minWidth: 52, textAlign: 'right' }}>
                          ${(it.price * it.qty).toFixed(2)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${it.name}`}
                          onClick={() => removeCartItem(it.itemId)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--ink)',
                            opacity: 0.5,
                            cursor: 'pointer',
                            fontSize: 14,
                          }}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cartItems.length > 0 && (
              <div style={{ borderTop: '1.5px solid var(--ink)', paddingTop: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                  <span className="mono" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                    Subtotal
                  </span>
                  <span className="mono" style={{ fontSize: 16, fontWeight: 500 }}>
                    ${totalCartPrice.toFixed(2)}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button
                    type="button"
                    className="s-btn-primary"
                    onClick={() => {
                      setCartOpen(false);
                      setCheckoutOpen(true);
                    }}
                  >
                    Proceed to Checkout
                  </button>
                  <button
                    type="button"
                    className="s-btn-outline"
                    style={{ width: '100%' }}
                    onClick={() => {
                      setCartItems([]);
                      syncCartToServer([]);
                      setCartOpen(false);
                    }}
                  >
                    Clear bag
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* FULL-STACK STOREFRONT MODALS */}
      <AuthModal
        open={authOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <CatalogueModal
        open={catalogueOpen}
        user={user}
        wishlistIds={wishlistIds}
        onClose={() => setCatalogueOpen(false)}
        onAddToCart={addProductFromModal}
        onToggleWishlist={handleToggleWishlist}
        onRequireAuth={() => {
          setAuthInitialMode('login');
          setAuthOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        user={user}
        items={cartItems}
        onClose={() => setCheckoutOpen(false)}
        onOrderPlaced={handleOrderPlaced}
        onOpenOrders={() => {
          setAccountTab('orders');
          setAccountOpen(true);
        }}
        onRequireAuth={() => {
          setAuthInitialMode('login');
          setAuthOpen(true);
        }}
      />

      <AccountModal
        open={accountOpen}
        initialTab={accountTab}
        user={user}
        wishlistIds={wishlistIds}
        onClose={() => setAccountOpen(false)}
        onUserUpdated={setUser}
        onLogout={handleLogout}
        onToggleWishlist={handleToggleWishlist}
        onMoveWishlistToCart={(p) => addProductFromModal(p, p.variants[0]?.label || 'Single Bar (50 g)', p.price)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <AdminModal
        open={adminOpen}
        user={user}
        onClose={() => setAdminOpen(false)}
        onCatalogueChanged={reloadProducts}
      />
    </>
  );
}
