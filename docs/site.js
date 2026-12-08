// Progressive enhancement only: the page reads fine with JavaScript off.
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Entrance choreography. The page reads the same without it: these classes
  // only exist once JS has decided that motion is welcome.
  if (!reduced) {
    const hero = document.querySelector(".hero");
    hero
      ?.querySelectorAll(".eyebrow, h1, .lead, .lead-2, .cta-row, .micro, .note-card, .chip")
      .forEach((el, i) => {
        el.style.setProperty("--i", i);
        el.classList.add("enter");
      });
  }

  // A tighter top bar once the hero is behind you.
  const topbar = document.querySelector(".topbar");
  if (topbar) {
    const settle = () => topbar.classList.toggle("is-stuck", window.scrollY > 12);
    window.addEventListener("scroll", settle, { passive: true });
    settle();
  }

  // Reading progress.
  const bar = document.getElementById("progress");
  const paint = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? doc.scrollTop / max : 0})`;
  };
  window.addEventListener("scroll", paint, { passive: true });
  window.addEventListener("resize", paint);
  paint();

  // Active nav item.
  const links = [...document.querySelectorAll(".nav a")];
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = `#${entry.target.id}`;
          links.forEach((link) =>
            link.classList.toggle("is-active", link.getAttribute("href") === id)
          );
        }
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach((section) => watcher.observe(section));
  }

  // Pipeline stepper.
  const steps = [...document.querySelectorAll(".step")];
  const panels = [...document.querySelectorAll(".panel")];

  const pickStep = (index) => {
    steps.forEach((button, i) => {
      const on = i === index;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-selected", String(on));
    });
    panels.forEach((panel, i) => panel.classList.toggle("is-active", i === index));
  };

  steps.forEach((button, index) => {
    button.addEventListener("click", () => pickStep(index));
    button.addEventListener("keydown", (event) => {
      const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
      const fwd = event.key === "ArrowDown" || event.key === "ArrowRight";
      if (!back && !fwd) return;
      event.preventDefault();
      const next = (index + (fwd ? 1 : -1) + steps.length) % steps.length;
      pickStep(next);
      steps[next].focus();
    });
  });

  // Annotated note fields.
  const fields = [...document.querySelectorAll(".fm")];
  const notes = [...document.querySelectorAll(".ex")];

  const pickField = (name) => {
    fields.forEach((button) => {
      const on = button.dataset.field === name;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-selected", String(on));
    });
    notes.forEach((note) => note.classList.toggle("is-active", note.dataset.explain === name));
  };

  fields.forEach((button) => {
    button.addEventListener("click", () => pickField(button.dataset.field));
  });

  // Copy buttons.
  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const wrap = button.closest(".tree-wrap, .code-wrap");
      const code = wrap?.querySelector("code");
      if (!code || !navigator.clipboard) return;
      try {
        await navigator.clipboard.writeText(code.innerText);
        const label = button.textContent;
        button.textContent = "copied";
        setTimeout(() => {
          button.textContent = label;
        }, 1400);
      } catch {
        /* clipboard blocked — the text is still selectable */
      }
    });
  });

  // Entrance reveals.
  const targets = document.querySelectorAll(
    ".card, .mini, .rules > li, .takeaways > li, .stepper, .note-demo, .payoff, .pull, .keys, .tree-wrap"
  );

  if (reduced || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("in"));
    return;
  }

  const revealer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        revealer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );

  // Neighbours arrive in sequence rather than all at once.
  const sequenced = ".card, .mini, .rules > li, .takeaways > li";
  targets.forEach((el) => {
    if (el.matches(sequenced)) {
      const index = [...el.parentElement.children].indexOf(el);
      el.style.setProperty("--i", Math.min(index, 6));
    }
    el.classList.add("reveal");
    revealer.observe(el);
  });
})();
