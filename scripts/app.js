import { SITE_COPY } from './i18n.js?v=1.3.0';

// Paste final approved store listing URLs here once published:
const STORE_URLS = {
  chrome: 'https://github.com/oaboelazm/TabSnooze/releases/tag/v1.3.0',
  edge: 'https://github.com/oaboelazm/TabSnooze/releases/tag/v1.3.0',
  opera: 'https://github.com/oaboelazm/TabSnooze/releases/tag/v1.3.0',
  firefox: 'https://github.com/oaboelazm/TabSnooze#official-stores--browser-support',
};

let currentLang = 'en';
let currentTheme = 'dark';
let currentAccent = 'indigo';
let heroLoopTimer = null;

let simItems = [
  {
    id: 'sim_1',
    title: 'TabSnooze — Official Showcase',
    domain: 'oaboelazm.github.io',
    when: 'Tomorrow · 9 AM',
    note: 'Verify Chrome Web Store link once approved',
  },
];

const el = {
  langToggleBtn: document.getElementById('langToggleBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  pgTabChoices: document.getElementById('pgTabChoices'),
  pgNoteInput: document.getElementById('pgNoteInput'),
  pgSwatches: document.getElementById('pgSwatches'),
  pgPresets: document.getElementById('pgPresets'),
  pgList: document.getElementById('pgList'),
  pgTriggerWakeBtn: document.getElementById('pgTriggerWakeBtn'),
  demoBannerStack: document.getElementById('demoBannerStack'),
  copyCloneBtn: document.getElementById('copyCloneBtn'),
  // Hero motion nodes
  heroLiveRam: document.getElementById('heroLiveRam'),
  heroTabCount: document.getElementById('heroTabCount'),
  heroFocusState: document.getElementById('heroFocusState'),
  heroExtraCount: document.getElementById('heroExtraCount'),
  heroBadgeCount: document.getElementById('heroBadgeCount'),
  heroActionStatus: document.getElementById('heroActionStatus'),
  heroPopupMockup: document.getElementById('heroPopupMockup'),
  heroToastMockup: document.getElementById('heroToastMockup'),
  heroSelectedTile: document.getElementById('heroSelectedTile'),
  kbdAlt: document.getElementById('kbdAlt'),
  kbdS: document.getElementById('kbdS'),
  // Tour controls
  tourTabSwitcher: document.getElementById('tourTabSwitcher'),
  tourActiveUrl: document.getElementById('tourActiveUrl'),
  tourLiveAge: document.getElementById('tourLiveAge'),
  tourScreenSelect: document.getElementById('tourScreenSelect'),
  tourShotImg: document.getElementById('tourShotImg'),
  storyRamBadge: document.getElementById('storyRamBadge'),
};

function applyLanguage(lang) {
  currentLang = lang;
  const copy = SITE_COPY[lang] || SITE_COPY.en;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  el.langToggleBtn.textContent = lang === 'ar' ? 'EN' : 'عربي';

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const val = copy[node.dataset.i18n];
    if (val) node.textContent = val;
  });
  renderSimList();
}

function applyTheme(theme) {
  currentTheme = theme;
  document.documentElement.setAttribute('data-theme', theme);
}

function applyAccent(accent) {
  currentAccent = accent;
  document.documentElement.setAttribute('data-accent', accent);
  document.querySelectorAll('.pg-swatch').forEach((s) => {
    s.classList.toggle('active', s.dataset.accent === accent);
  });
}

function renderSimList(notice = '') {
  const copy = SITE_COPY[currentLang];
  el.pgList.innerHTML = '';

  if (notice) {
    const tip = document.createElement('div');
    tip.className = 'pg-item-note';
    tip.textContent = notice;
    el.pgList.appendChild(tip);
  }

  if (simItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'pg-item';
    empty.style.color = 'var(--text-muted)';
    empty.textContent = copy.pgEmpty;
    el.pgList.appendChild(empty);
    return;
  }

  for (const item of simItems) {
    const card = document.createElement('div');
    card.className = 'pg-item';

    const top = document.createElement('div');
    top.className = 'pg-item-top';
    top.innerHTML = `<span>${item.title}</span><span class="pg-item-time">${item.when}</span>`;
    card.appendChild(top);

    if (item.note) {
      const note = document.createElement('div');
      note.className = 'pg-item-note';
      note.textContent = `📝 ${item.note}`;
      card.appendChild(note);
    }

    const actions = document.createElement('div');
    actions.className = 'pg-item-actions';

    const peekBtn = document.createElement('button');
    peekBtn.type = 'button';
    peekBtn.className = 'pg-act';
    peekBtn.textContent = copy.pgPreviewBtn;
    peekBtn.addEventListener('click', () => {
      renderSimList(copy.pgPeekNotice);
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'pg-act';
    clearBtn.textContent = copy.pgClearBtn;
    clearBtn.addEventListener('click', () => {
      simItems = simItems.filter((x) => x.id !== item.id);
      renderSimList();
    });

    actions.append(peekBtn, clearBtn);
    card.appendChild(actions);
    el.pgList.appendChild(card);
  }
}

function spawnDemoBanner(item) {
  const copy = SITE_COPY[currentLang];
  const toast = document.createElement('div');
  toast.className = 'demo-toast';

  toast.innerHTML = `
    <img src="assets/icon128.png" alt="" />
    <div class="demo-toast-body">
      <div class="demo-toast-head">
        <span><strong>TabSnooze</strong> · ${copy.visNow}</span>
        <button type="button" class="demo-close" aria-label="Close">×</button>
      </div>
      <div class="demo-toast-title">${item.title}</div>
      ${item.note ? `<div class="demo-toast-note">📝 ${item.note}</div>` : ''}
      <div class="demo-toast-actions">
        <button type="button" class="vt-primary">${copy.visOpenTab}</button>
        <button type="button" class="vt-ghost" dir="ltr">+30m</button>
      </div>
    </div>
  `;

  toast.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => toast.remove());
  });

  el.demoBannerStack.prepend(toast);
  while (el.demoBannerStack.children.length > 3) {
    el.demoBannerStack.lastElementChild.remove();
  }
}

function startHeroMotionLoop() {
  const victims = [...document.querySelectorAll('.c-tab.snooze-victim')];
  let step = 0;

  const runCycle = () => {
    const copy = SITE_COPY[currentLang] || SITE_COPY.en;
    if (step === 0) {
      // Phase 0: 42 tabs open, pressing Alt+S
      victims.forEach((v) => v.classList.remove('vanished'));
      el.heroExtraCount?.classList.remove('vanished');
      el.heroLiveRam.textContent = 'RAM: 3.8 GB';
      el.heroLiveRam.classList.remove('calm');
      if (el.heroTabCount) {
        el.heroTabCount.textContent = copy.heroTabsOpen;
        el.heroTabCount.classList.remove('calm');
      }
      if (el.heroFocusState) {
        el.heroFocusState.textContent = copy.heroFocusHigh;
        el.heroFocusState.classList.remove('calm');
      }
      el.heroBadgeCount.textContent = '3';
      el.heroActionStatus.textContent = copy.heroCycle1;
      el.heroPopupMockup?.classList.remove('dimmed');
      el.heroToastMockup?.classList.remove('visible');
      el.kbdAlt?.classList.add('pressed');
      el.kbdS?.classList.add('pressed');
      el.heroSelectedTile?.classList.add('selected');
      setTimeout(() => {
        el.kbdAlt?.classList.remove('pressed');
        el.kbdS?.classList.remove('pressed');
      }, 450);
    } else if (step === 1) {
      // Phase 1: Snoozing tabs cleanly, RAM plunges, distraction clears
      victims.forEach((v, i) => {
        setTimeout(() => v.classList.add('vanished'), i * 95);
      });
      setTimeout(() => el.heroExtraCount?.classList.add('vanished'), 460);
      el.heroLiveRam.textContent = 'RAM: 0.9 GB';
      el.heroLiveRam.classList.add('calm');
      if (el.heroTabCount) {
        el.heroTabCount.textContent = copy.heroTabsCalm;
        el.heroTabCount.classList.add('calm');
      }
      if (el.heroFocusState) {
        el.heroFocusState.textContent = copy.heroFocusCalm;
        el.heroFocusState.classList.add('calm');
      }
      el.heroBadgeCount.textContent = '8';
      el.heroActionStatus.textContent = copy.heroCycle2;
    } else {
      // Phase 2: Floating cross-tab alert wakes right on schedule
      el.heroPopupMockup?.classList.add('dimmed');
      el.heroToastMockup?.classList.add('visible');
      el.heroActionStatus.textContent = copy.heroCycle3;
    }
    step = (step + 1) % 3;
  };

  runCycle();
  if (heroLoopTimer) clearInterval(heroLoopTimer);
  heroLoopTimer = setInterval(runCycle, 3200);
}

function initSpotlightAndMagnetic() {
  document.querySelectorAll('.spotlight-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  });

  if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - rect.left - rect.width / 2) * 0.14;
        const dy = (e.clientY - rect.top - rect.height / 2) * 0.14;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }
}

function initScrollStorytelling() {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);

  gsap.to('#scrollProgress', {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
    },
  });

  if (!reduced) {
    document.querySelectorAll('[data-parallax]').forEach((node) => {
      const speed = Number(node.dataset.parallax) || 0.15;
      gsap.to(node, {
        y: () => speed * -180,
        ease: 'none',
        scrollTrigger: {
          trigger: node.closest('section') || document.body,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    });

    gsap.utils.toArray('.benefit-card, .store-card, .tour-card, .inst-card, .priv-pillar').forEach((card) => {
      gsap.fromTo(
        card,
        { y: 16, opacity: 0.92 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: card,
            start: 'top 98%',
            once: true,
          },
        }
      );
    });
  }

  const beats = document.querySelectorAll('.story-beat');
  const visuals = document.querySelectorAll('.story-visual-state');
  const stepPills = document.querySelectorAll('.ss-pill');

  const activateBeat = (act) => {
    beats.forEach((b) => b.classList.toggle('active', b.dataset.act === act));
    visuals.forEach((v) => v.classList.toggle('active', v.dataset.actVisual === act));
    stepPills.forEach((p) => p.classList.toggle('active', p.dataset.jumpAct === act));
    if (el.storyRamBadge) {
      const calm = act === '3';
      el.storyRamBadge.textContent = calm ? '0.9 GB RAM' : act === '2' ? '318 Saved' : '4.3 GB RAM';
      el.storyRamBadge.className = `ss-ram-badge ${calm ? 'calm' : 'danger'}`;
    }
  };

  stepPills.forEach((pill) => {
    pill.addEventListener('click', () => activateBeat(pill.dataset.jumpAct));
  });

  beats.forEach((beat) => {
    ScrollTrigger.create({
      trigger: beat,
      start: 'top 58%',
      end: 'bottom 42%',
      onEnter: () => activateBeat(beat.dataset.act),
      onEnterBack: () => activateBeat(beat.dataset.act),
    });
  });
}

function initTourInteractiveMockups() {
  const tabBtns = [...el.tourTabSwitcher.querySelectorAll('.mini-switch')];
  let idx = 0;
  const ageLabels = ['now', '1m ago', '2m ago'];

  const selectTourTab = (btn, ageIndex) => {
    tabBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    el.tourActiveUrl.textContent = `https://${btn.dataset.tabName}`;
    el.tourLiveAge.textContent =
      currentLang === 'ar'
        ? ageIndex === 0 ? 'الآن' : `منذ ${ageIndex} د`
        : ageLabels[ageIndex % ageLabels.length];
  };

  tabBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      idx = i;
      selectTourTab(btn, i);
    });
  });

  setInterval(() => {
    idx = (idx + 1) % tabBtns.length;
    selectTourTab(tabBtns[idx], idx);
  }, 2800);

  const stageCanvas = document.getElementById('tourStageCanvas');
  el.tourScreenSelect.querySelectorAll('.mini-switch').forEach((btn) => {
    btn.addEventListener('click', () => {
      el.tourScreenSelect.querySelectorAll('.mini-switch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const isSidePanel = btn.dataset.shot.includes('sidepanel');
      stageCanvas?.classList.toggle('sidepanel-mode', isSidePanel);
      el.tourShotImg.style.opacity = '0.35';
      setTimeout(() => {
        el.tourShotImg.src = btn.dataset.shot;
        el.tourShotImg.style.opacity = '1';
      }, 140);
    });
  });
}

// Global Event Listeners
el.langToggleBtn.addEventListener('click', () => {
  applyLanguage(currentLang === 'en' ? 'ar' : 'en');
});

el.themeToggleBtn.addEventListener('click', () => {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
});

el.pgTabChoices.querySelectorAll('.pg-choice').forEach((btn) => {
  btn.addEventListener('click', () => {
    el.pgTabChoices.querySelectorAll('.pg-choice').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    el.pgNoteInput.value = btn.dataset.defaultNote || '';
  });
});

el.pgSwatches.querySelectorAll('.pg-swatch').forEach((sw) => {
  sw.addEventListener('click', () => applyAccent(sw.dataset.accent));
});

el.pgPresets.querySelectorAll('.pg-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    const activeTab = el.pgTabChoices.querySelector('.pg-choice.active');
    const newItem = {
      id: `sim_${Date.now()}`,
      title: activeTab?.dataset.title || 'Sample Tab',
      domain: activeTab?.dataset.domain || 'web',
      when: btn.dataset.when || 'Later',
      note: el.pgNoteInput.value.trim(),
    };
    simItems.unshift(newItem);
    simItems = simItems.slice(0, 4);
    renderSimList();
  });
});

el.pgTriggerWakeBtn.addEventListener('click', () => {
  const first = simItems[0] || {
    title: 'oaboelazm/TabSnooze — Store Release v1.2',
    note: el.pgNoteInput.value.trim() || 'Upload Web Store screenshots & ZIP package',
  };
  spawnDemoBanner(first);
});

el.copyCloneBtn.addEventListener('click', async () => {
  const copy = SITE_COPY[currentLang];
  try {
    await navigator.clipboard.writeText('git clone https://github.com/oaboelazm/TabSnooze.git');
    el.copyCloneBtn.textContent = copy.copiedClone;
    setTimeout(() => {
      el.copyCloneBtn.textContent = copy.copyCloneBtn;
    }, 2200);
  } catch {
    // Fallback ignored
  }
});

function initStoreLinks() {
  document.querySelectorAll('[data-store-link]').forEach((anchor) => {
    const targetUrl = STORE_URLS[anchor.dataset.storeLink];
    if (targetUrl) anchor.href = targetUrl;
  });
}

// Boot
applyLanguage('en');
applyTheme('dark');
applyAccent('indigo');
initStoreLinks();
renderSimList();
initSpotlightAndMagnetic();
initScrollStorytelling();
initTourInteractiveMockups();
startHeroMotionLoop();
