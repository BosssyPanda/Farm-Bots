/*
 * MOCK-UP of the lesson step screen (founder line 151): a static page, not game code. option-a.html and option-b.html
 * (?kind=watch|predict|fill|write&w=1440|1024, default predict at 1440) draw one screen over a backdrop of the real island (captured from the running
 * game by capture.mjs, with every kit part hidden except the top signs, Tour, Reset view and the help label).
 *
 * Step words are verbatim from the pilot on m1-foundation (435fb2c, content/islands/home-farm/concepts/B2.3.1/:
 * concept.json walk watch, predict, tweak, fill, write; each step.json and program). XP from content/economy/params.ts
 * (STEP_XP: watch 2, predict 5, fill 8, write 12; a Predict pays 2 on the second try). The answer marks follow the
 * engine's keys at 79379ee (predict key.choice 2; watch key.lines 1, 2 with frame 2 a plant at x 1, y 0).
 * DRAFT words (mock only, not approved): the "Right" and "Not graded" tags, the right lines, the phase tags, "Got it",
 * "Next step", "Challenge", "Lesson", and the Write step's wrong line, which stands in for the engine's own message.
 */
(function () {
  const WALK = 5;
  const STEPS = {
    watch: {
      n: 1, name: "Watch", title: "Lines Run in Order",
      goal: "Watch Bossy. The lines run in order, from the top line down.",
      code: ["drone.moveEast();", "drone.plant(Crop.WHEAT);"],
    },
    predict: {
      n: 2, name: "Predict", title: "Count the Moves",
      goal: "This code moves Bossy, then plants corn.",
      code: ["drone.moveEast();", "drone.moveEast();", "drone.plant(Crop.CORN);"],
      question: "Where does the corn land?",
      choices: ["(0, 0)", "(1, 0)", "(2, 0)", "(3, 0)"],
      right: 2, picked: 1,
      slip: "You counted 1 move. Count both moveEast lines.",
    },
    fill: {
      n: 4, name: "Fill", title: "Plant Carrot",
      goal: "Plant carrot on (2, 0). Fill the blanks.",
      code: ["drone.moveEast();", "drone.plant(Crop.WHEAT);", "drone.@0();", "drone.plant(Crop.@1);"],
      accepted: ["moveEast", "CARROT"],
      reason: "That crop is already planted on (1, 0). The goal asks for carrot.",
    },
    write: {
      n: 5, name: "Write", title: "Plant the Pumpkin",
      goal: "The code ends with Bossy on (3, 0). Write the 1 line that plants pumpkin there.",
      code: ["drone.moveEast();", "drone.plant(Crop.WHEAT);", "drone.moveEast();", "drone.moveEast();"],
      answer: "drone.plant(Crop.PUMPKIN);",
    },
  };

  const params = new URLSearchParams(location.search);
  const option = (params.get("option") || document.body.dataset.option) === "B" ? "B" : "A";
  const kind = STEPS[params.get("kind")] ? params.get("kind") : "predict";
  const w = params.get("w") === "1024" ? "1024" : "1440";
  const step = STEPS[kind];
  document.body.classList.add("w" + w);

  const ARROW = '<svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true"><path d="M5 3 L23 14 L5 25 Z" fill="#8FE07A" stroke="#2B1D14" stroke-width="3" stroke-linejoin="round"/></svg>';

  function hl(src) {
    return src
      .replace(/^drone\.(\w+)\(/, (all, name) => (name.startsWith("@") ? all : `drone.<span class="m">${name}</span>(`))
      .replace(/\bCrop\b/g, '<span class="t">Crop</span>');
  }
  function withBlanks(src) {
    return src.replace(/@(\d)/g, (_match, i) => `<span class="blank ok">${step.accepted[Number(i)]}</span>`);
  }
  function pegs(n) {
    let out = '<span class="pegs" aria-hidden="true">';
    for (let i = 1; i <= WALK; i += 1) out += `<i class="${i < n ? "done" : i === n ? "now" : ""}"></i>`;
    return out + "</span>";
  }
  function codeBlock(end) {
    const rows = step.code.map((src, i) => {
      const cls = kind === "watch" && i === 1 ? "lit" : kind === "write" ? "locked" : "";
      const body = kind === "fill" ? withBlanks(hl(src)) : hl(src);
      return `<div class="ln ${cls}"><span class="no">${i + 1}</span><span class="src">${body}</span></div>`;
    });
    if (kind === "write") {
      rows.push(`<div class="ln edit"><span class="no">5</span><span class="src">${hl(step.answer)}<span class="caret"></span></span></div>`);
    }
    return `<div class="code${end ? " end" : ""}">${rows.join("")}</div>`;
  }
  function headNote() {
    return { watch: "Read only", predict: "Read only", fill: "2 blanks", write: "Line 5 is yours" }[kind];
  }
  function choices() {
    const cells = step.choices.map((text, i) => {
      if (i === step.picked) return `<button class="choice is-wrong">${text}<span class="mark bad">Not yet</span></button>`;
      if (i === step.right) return `<button class="choice is-right">${text}<span class="mark ok">Right</span></button>`;
      return `<button class="choice">${text}</button>`;
    });
    return `<p class="q">${step.question}</p><div class="choices">${cells.join("")}</div>`;
  }
  function inspector() {
    return '<div class="inspect"><span>drone.x() <b>1</b></span><span>drone.y() <b>0</b></span></div>';
  }
  function feedback() {
    switch (kind) {
      case "watch":
        return `<div class="fb"><span class="tag info">Not graded</span><span class="fb-text">Line 2 is running: Bossy plants wheat on (1, 0). Press Got it when the order is clear.</span></div>${inspector()}`;
      case "predict":
        return `<div class="fb"><span class="tag bad">Not yet</span><span class="fb-text"><b>(1, 0)</b> ${step.slip}</span></div>` +
          '<div class="fb"><span class="tag ok">Right</span><span class="fb-text">Bossy planted the corn on (2, 0).</span><span class="xp">+2 XP</span></div>';
      case "fill":
        return `<div class="fb"><span class="tag bad">Not yet</span><span class="fb-text"><b>WHEAT</b> in blank 2: ${step.reason}</span></div>` +
          '<div class="fb"><span class="tag ok">Right</span><span class="fb-text">Both blanks fit. Bossy planted carrot on (2, 0).</span><span class="xp">+8 XP</span></div>';
      default:
        return '<div class="fb"><span class="tag bad">Not yet</span><span class="fb-text">(3, 0) holds wheat. The goal asks for pumpkin.</span></div>' +
          '<div class="fb"><span class="tag ok">Right</span><span class="fb-text">All 3 test fields match: pumpkin on (3, 0).</span><span class="xp">+12 XP</span></div>';
    }
  }
  function dock() {
    if (kind === "watch") {
      return `<div class="dock"><div class="phase">Line 2 of 2</div><div class="dock-row"><button class="text-btn">Replay</button>` +
        `<div class="slot"><button class="plank-btn">${ARROW}Got it</button></div></div></div>`;
    }
    const phase = { predict: "Next: step 3 of 5", fill: "Next: step 5 of 5", write: "Next: challenge First Sprout" }[kind];
    const label = kind === "write" ? "Challenge" : "Next step";
    return `<div class="dock"><div class="phase">${phase}</div><div class="slot"><button class="plank-btn">${ARROW}${label}</button></div></div>`;
  }
  function minis() {
    return `<div class="minis">${kind === "write" ? '<button class="mini">Hint</button>' : ""}<button class="mini">Lesson</button></div>`;
  }

  let html = `<div class="mock-mark">MOCK-UP · Option ${option} · ${step.name} · ${w} px</div>`;
  if (option === "A") {
    html += `<div class="ticket"><div class="walk"><span class="walk-label">Step ${step.n} of ${WALK}</span>${pegs(step.n)}<span class="step-title">${step.title}</span></div>` +
      `<div class="goal-row"><span class="goal">${step.goal}</span>${minis()}</div></div>`;
    html += `<div class="clip"><div class="sheet-head"><span class="file">Strategy.java</span><span class="head-note">${headNote()}</span></div>` +
      codeBlock(false) + (kind === "predict" ? `<div class="sheet-q">${choices()}</div>` : "") +
      `<div class="sheet-foot">${feedback()}</div></div>`;
  } else {
    const middle = kind === "predict" ? choices() : {
      watch: `<p class="lnote">Not graded. Watch the lit line on the clipboard and Bossy on the field.</p>${inspector()}`,
      fill: '<p class="lnote">Fill the 2 blanks on the clipboard, then press Check.</p>',
      write: '<p class="lnote">Write your line on line 5 of the clipboard, then press Run.</p>',
    }[kind];
    const feed = kind === "watch" ? "" : `<div class="lfeed">${feedback()}</div>`;
    html += `<div class="lboard"><div class="lface"><div class="lhead"><span class="lhead-left"><span class="walk-label">Step ${step.n} of ${WALK}</span>${pegs(step.n)}</span>` +
      `<button class="text-btn">Lesson</button></div><div class="lcard"><h2 class="ltitle">${step.title}</h2><p class="lgoal">${step.goal}</p>` +
      `${kind === "write" ? '<div class="minis"><button class="mini">Hint</button></div>' : ""}<div class="lrule"></div>${middle}${feed}</div></div></div>`;
    html += `<div class="clip"><div class="sheet-head"><span class="file">Strategy.java</span><span class="head-note">${headNote()}</span></div>${codeBlock(true)}</div>`;
  }
  html += dock();

  const screen = document.querySelector(".screen");
  screen.innerHTML = html;
  const backdrop = `../../work/lesson-steps/backdrop-${w}.png`;
  const img = new Image();
  img.onload = () => {
    screen.style.backgroundImage = `url('${backdrop}')`;
    document.fonts.ready.then(() => { document.body.dataset.ready = "1"; });
  };
  img.onerror = () => { document.body.dataset.ready = "no-backdrop"; };
  img.src = backdrop;
})();
