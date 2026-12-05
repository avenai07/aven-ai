// Floating Customer Assistant powered by NVIDIA Nemotron 3 Ultra 550B
import { escapeHtml, siteUrl, siteRoutePath } from './site-data-default.js';
import { logChatInteraction } from './firebase-client.js';

const ROUTE_LABELS = {
  '/services/': 'Browse Services',
  '/services/ai-automation/': 'AI Assistants',
  '/services/web-app-engineering/': 'Websites & Software',
  '/services/mobile-app-development/': 'Mobile Apps',
  '/services/cloud-devops/': 'Cloud & DevOps',
  '/services/data-analytics-bi/': 'Data & Dashboards',
  '/services/ui-ux-product-design/': 'UI/UX Design',
  '/services/digital-marketing-seo-geo/': 'SEO & Search Growth',
  '/services/cybersecurity-compliance/': 'Security & Compliance',
  '/pricing/': 'See Pricing & Estimator',
  '/contact/': 'Request a Proposal',
  '/explore/': 'Explore Hub',
  '/explore/projects/': 'Client Projects',
  '/explore/research/': 'Research Notes',
  '/locations/': 'Nepal & Global Locations',
  '/locations/kathmandu-valley/': 'Kathmandu Valley Hub',
  '/locations/nepal-nationwide/': 'All Over Nepal',
  '/faq/': 'All FAQs',
  '/about/': 'About Us'
};

function buildKnowledgeBrief(catalog) {
  const cfg = catalog.site_config || {};
  const services = (catalog.services || [])
    .map((s) => `- ${s.title} (from ${s.startingPrice}, ${s.timeline}): ${s.tagline} -> /services/${s.slug}/`)
    .join('\n');
  const process = (cfg.deliveryProcess || [])
    .map((p) => `${p.step}. ${p.title} (${p.duration}): ${p.summary}`)
    .join('\n');
  const pricing = (catalog.pricing_tiers || [])
    .map((p) => `- ${p.name}: ${p.price} (${p.cadence}) — ${p.description}`)
    .join('\n');
  const locations = (catalog.locations || [])
    .map((l) => `- ${l.name} (${l.timezone}) -> /locations/${l.slug}/`)
    .join('\n');
  const explore = (catalog.explore_items || [])
    .slice(0, 6)
    .map((e) => `- [${e.type}] ${e.title}: ${e.excerpt} -> /explore/${e.type}/${e.slug}/`)
    .join('\n');
  const faqs = (catalog.faqs || [])
    .slice(0, 8)
    .map((f) => `Q: ${f.question} | A: ${f.answer}`)
    .join('\n');

  return `
BRAND: ${cfg.brandName || 'Aven AI'} | Base: ${cfg.headquarters || 'Kathmandu, Nepal (Delivering Nationwide Across Nepal & Remote)'} | Email: ${cfg.email || 'hello@avenai.digital'} | Reply SLA: ${cfg.responseSla || 'Within 4 business hours'}
INDUSTRIES: ${(cfg.sectors || []).join(', ')}

SERVICES:
${services}

5-STEP PROCESS:
${process}

PRICING PLANS (/pricing/):
${pricing}

LOCATIONS (/locations/):
${locations}

RECENT EXPLORE (/explore/):
${explore}

KEY FAQS (/faq/):
${faqs}
  `.trim();
}

function formatInlineMarkdown(raw) {
  let s = escapeHtml(raw);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  const placeholders = [];
  s = s.replace(/\[([^\]]+)\]\((\/[^\s)]+|https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
    const token = `__AVENLINK_${placeholders.length}__`;
    const href = url.startsWith('/') ? siteUrl(url) : url;
    placeholders.push(`<a href="${escapeHtml(href)}">${label}</a>`);
    return token;
  });

  s = s.replace(
    /(^|[\s(])(\/(?:services|explore|pricing|locations|faq|testimonials|about|contact|privacy-policy|terms)(?:\/[a-z0-9-]*)?\/?)/gi,
    (_, prefix, path) => {
      const nice = ROUTE_LABELS[path] || path;
      return `${prefix}<a href="${escapeHtml(siteUrl(path))}">${escapeHtml(nice)}</a>`;
    }
  );

  placeholders.forEach((html, idx) => {
    s = s.replace(`__AVENLINK_${idx}__`, html);
  });
  return s;
}

function formatBotMarkdown(text) {
  const lines = String(text || '').split(/\r?\n/);
  const out = [];
  let listType = null;

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    if (/^#{1,4}\s+/.test(line)) {
      closeList();
      out.push(`<h4 class="chat-heading">${formatInlineMarkdown(line.replace(/^#{1,4}\s+/, ''))}</h4>`);
    } else if (/^>\s+/.test(line)) {
      closeList();
      out.push(`<blockquote class="chat-quote">${formatInlineMarkdown(line.slice(2))}</blockquote>`);
    } else if (/^[-*•]\s+/.test(line)) {
      if (listType !== 'ul') {
        closeList();
        out.push('<ul class="chat-list">');
        listType = 'ul';
      }
      out.push(`<li>${formatInlineMarkdown(line.replace(/^[-*•]\s+/, ''))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (listType !== 'ol') {
        closeList();
        out.push('<ol class="chat-list">');
        listType = 'ol';
      }
      out.push(`<li>${formatInlineMarkdown(line.replace(/^\d+\.\s+/, ''))}</li>`);
    } else {
      closeList();
      out.push(`<p>${formatInlineMarkdown(line)}</p>`);
    }
  }
  closeList();
  return out.join('');
}

function extractActionLinks(text) {
  const matches = String(text || '').match(/\/(?:services|explore|pricing|locations|faq|testimonials|about|contact)(?:\/[a-z0-9-]+)*\/?/gi) || [];
  const seen = new Set();
  const chips = [];
  for (const m of matches) {
    const clean = m.endsWith('/') ? m : `${m}/`;
    if (seen.has(clean) || clean === siteRoutePath()) continue;
    seen.add(clean);
    chips.push({ url: siteUrl(clean), label: ROUTE_LABELS[clean] || clean });
    if (chips.length >= 2) break;
  }
  return chips;
}

function stripTrailingLinkLine(text) {
  // Remove standalone trailing `[Label](/path/) | [Label](/path/)` line since action pills render cleanly below the bubble.
  return String(text || '').replace(/\n+(?:\[[^\]]+\]\(\/[^\s)]+\)(?:\s*[|•·,]\s*)?)+$/i, '').trim();
}

function nextFollowUpChips(userText, replyText) {
  const q = `${userText} ${replyText}`.toLowerCase();
  if (q.includes('pric') || q.includes('cost') || q.includes('budget')) {
    return [
      { label: 'What is in Starter Sprint?', prompt: 'What is included in the Starter Sprint plan?' },
      { label: '5-day audit details', prompt: 'How does the $950 5-day audit work?' },
      { label: 'How do we start?', prompt: 'What happens after I request a proposal?' }
    ];
  }
  if (q.includes('process') || q.includes('step') || q.includes('timeline') || q.includes('week')) {
    return [
      { label: 'Typical launch time', prompt: 'How fast can a basic website or AI chatbot launch?' },
      { label: 'Can I edit pages later?', prompt: 'Can I update services and images myself after launch?' },
      { label: 'See pricing', prompt: 'What are the main pricing options?' }
    ];
  }
  if (q.includes('service') || q.includes('build') || q.includes('ai') || q.includes('seo')) {
    return [
      { label: 'How much does it cost?', prompt: 'What do projects typically cost to start?' },
      { label: 'Our 5-step process', prompt: 'Walk me through your 5-step process briefly.' },
      { label: 'Industries served', prompt: 'Which industries do you work with?' }
    ];
  }
  return [
    { label: 'Core services', prompt: 'What are the main services Aven AI offers?' },
    { label: 'How we work', prompt: 'Walk me through your 5-step process briefly.' },
    { label: 'Pricing options', prompt: 'What are the main pricing options?' }
  ];
}

export function initChatbotWidget(catalog) {
  if (document.body.hasAttribute('data-no-chatbot')) return;
  const cfg = window.AVEN_CHAT_CONFIG || {
    CHAT_API_URL: 'https://purple-mud-5d5b.prashantexperimentiqw.workers.dev',
    MODEL: 'nvidia/nemotron-3-ultra-550b-a55b',
    DEFAULT_TEMPERATURE: 0.45,
    MAX_HISTORY: 8
  };

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'aven-chat-launcher';
  launcher.setAttribute('aria-label', 'Open Aven AI Assistant');
  launcher.innerHTML = `<span class="aven-chat-dot" aria-hidden="true"></span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>Ask Aven AI</span>`;

  const panel = document.createElement('section');
  panel.className = 'aven-chat-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Aven AI Assistant');
  panel.innerHTML = `
    <header class="aven-chat-header">
      <div class="aven-chat-identity">
        <span class="aven-chat-avatar" aria-hidden="true">A</span>
        <div class="aven-chat-title">
          <strong>Aven AI Assistant <span class="aven-chat-dot" aria-hidden="true"></span></strong>
          <span>Ask about services, pricing &amp; how we work</span>
        </div>
      </div>
      <div class="aven-chat-controls">
        <button type="button" class="aven-chat-hdr-btn" id="aven-think-toggle" aria-pressed="false" title="Toggle detailed reasoning">Deep</button>
        <button type="button" class="aven-chat-hdr-btn" id="aven-chat-clear" title="Start new chat">Reset</button>
        <button type="button" class="aven-chat-hdr-btn" id="aven-chat-close" aria-label="Close chat">✕</button>
      </div>
    </header>
    <div class="aven-chat-context-bar">
      <span>Viewing: <strong>${escapeHtml(document.title.split('—')[0].trim().slice(0, 32))}</strong></span>
      <a href="${escapeHtml(siteUrl('/contact/'))}">Get a Proposal →</a>
    </div>
    <div class="aven-chat-messages" id="aven-chat-messages" aria-live="polite"></div>
    <div class="aven-chat-chips" id="aven-chat-chips"></div>
    <form class="aven-chat-form" id="aven-chat-form">
      <input class="aven-chat-input" id="aven-chat-input" type="text" placeholder="Ask a question..." autocomplete="off" required>
      <button class="aven-chat-send" id="aven-chat-send" type="submit" aria-label="Send message">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      </button>
    </form>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  const messagesEl = panel.querySelector('#aven-chat-messages');
  const chipsEl = panel.querySelector('#aven-chat-chips');
  const formEl = panel.querySelector('#aven-chat-form');
  const inputEl = panel.querySelector('#aven-chat-input');
  const sendBtn = panel.querySelector('#aven-chat-send');
  const thinkBtn = panel.querySelector('#aven-think-toggle');
  const clearBtn = panel.querySelector('#aven-chat-clear');
  const closeBtn = panel.querySelector('#aven-chat-close');

  let deepThinking = false;
  let busy = false;
  let history = [];
  const knowledgeBrief = buildKnowledgeBrief(catalog);

  function setChips(list) {
    chipsEl.innerHTML = list
      .map((c) => `<button type="button" class="chat-chip" data-prompt="${escapeHtml(c.prompt)}">${escapeHtml(c.label)}</button>`)
      .join('');
  }

  function addRow(role) {
    const row = document.createElement('div');
    row.className = `chat-msg-row ${role}`;
    const bubble = document.createElement('div');
    bubble.className = 'chat-msg';
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return { row, bubble };
  }

  function appendAssistantExtras(row, rawText) {
    const actions = extractActionLinks(rawText);
    if (actions.length) {
      const actDiv = document.createElement('div');
      actDiv.className = 'chat-action-links';
      actDiv.innerHTML = actions
        .map((a) => `<a class="chat-action-pill" href="${escapeHtml(a.url)}">${escapeHtml(a.label)} →</a>`)
        .join('');
      row.appendChild(actDiv);
    }
    const tools = document.createElement('div');
    tools.className = 'chat-msg-tools';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'chat-copy-btn';
    copyBtn.textContent = 'Copy answer';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(rawText);
        copyBtn.textContent = 'Copied';
        setTimeout(() => { copyBtn.textContent = 'Copy answer'; }, 1600);
      } catch {
        // ignore clipboard denial
      }
    });
    tools.appendChild(copyBtn);
    row.appendChild(tools);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function showWelcome() {
    messagesEl.innerHTML = '';
    const { bubble } = addRow('assistant');
    bubble.innerHTML = formatBotMarkdown(
      `Hi! I can help you find the right digital service, explain how our projects work, or give a quick price range.\n\nWhat are you looking to build today?`
    );
    setChips([
      { label: 'Our services', prompt: 'What main services does Aven AI offer?' },
      { label: 'How we work', prompt: 'Walk me through your 5-step process briefly.' },
      { label: 'Pricing options', prompt: 'How does pricing work and what is the easiest way to start?' },
      { label: 'This page', prompt: 'Summarize what is on this current page in 3 short points.' }
    ]);
  }
  showWelcome();

  launcher.addEventListener('click', () => {
    panel.classList.add('open');
    inputEl.focus();
  });

  closeBtn.addEventListener('click', () => {
    panel.classList.remove('open');
    launcher.focus();
  });

  clearBtn.addEventListener('click', () => {
    history = [];
    showWelcome();
  });

  thinkBtn.addEventListener('click', () => {
    deepThinking = !deepThinking;
    thinkBtn.setAttribute('aria-pressed', String(deepThinking));
  });

  chipsEl.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-prompt]');
    if (!chip || busy) return;
    sendQuery(chip.getAttribute('data-prompt'));
  });

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = inputEl.value.trim();
    if (!text || busy) return;
    inputEl.value = '';
    sendQuery(text);
  });

  async function sendQuery(userText) {
    busy = true;
    sendBtn.disabled = true;

    const userRow = addRow('user');
    userRow.bubble.textContent = userText;
    history.push({ role: 'user', content: userText });

    const pageExcerpt = (document.querySelector('main')?.innerText || '').replace(/\s+/g, ' ').slice(0, 900);
    const systemPrompt = [
      `You are Aven AI's friendly customer advisor powered by NVIDIA Nemotron 3 Ultra 550B.`,
      `Speak in warm, plain everyday English—clear, polite, and easy to scan.`,
      ``,
      `STRICT CONVERSATION & STRUCTURE RULES:`,
      `1. NEVER dump everything from the website at once. HARD CAP: use at most 3 to 4 bullet points in any reply (use 5 numbered steps ONLY if specifically asked about our 5-step process).`,
      `2. If asked a broad question like "what services do you offer?" or "what do you do?", group our 8 services into 4 concise themes (Websites & Apps, AI Assistants, Search & Growth, Cloud & Security) instead of listing all 8 one-by-one.`,
      `3. Keep replies crisp and scannable (45 to 95 words). Speak in warm, natural everyday English.`,
      `4. Follow this structure:`,
      `   - First line: 1 direct, helpful sentence answering what the customer asked.`,
      `   - Middle: 3–4 short bullets (\`- **Name:** brief line\`) ONLY when comparing options or steps.`,
      `   - Ending: 1 friendly clarifying question (e.g. asking what they want to build or their timeline), optionally mentioning 1–2 relevant routes like [Services](/services/) or [Pricing](/pricing/).`,
      `5. Never invent prices, timelines, or claims outside the catalog below.`,
      ``,
      `CURRENT PAGE: ${siteRoutePath()} — ${document.title}`,
      `PAGE EXCERPT: ${pageExcerpt}`,
      `\nAVEN AI CATALOG:\n${knowledgeBrief}`
    ].join('\n');

    const { row: botRow, bubble: botBubble } = addRow('assistant');
    botBubble.innerHTML = `<div class="chat-typing" aria-label="Aven AI is typing"><span></span><span></span><span></span></div>`;

    const startedAt = performance.now();
    let fullReply = '';
    let fullReasoning = '';
    let chatStatus = 'ok';

    try {
      const response = await fetch(cfg.CHAT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: cfg.MODEL,
          stream: true,
          deepThinking,
          maxTokens: deepThinking ? 1400 : 520,
          temperature: 0.45,
          messages: [
            { role: 'system', content: systemPrompt },
            ...history.slice(-(cfg.MAX_HISTORY || 8))
          ]
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.reasoning) fullReasoning += parsed.reasoning;
            if (parsed.delta) fullReply += parsed.delta;
            if (fullReply || fullReasoning) {
              botBubble.innerHTML = `${fullReasoning ? `<details class="chat-reasoning"><summary>Thought process</summary><p>${escapeHtml(fullReasoning)}</p></details>` : ''}${fullReply ? formatBotMarkdown(fullReply) : '<div class="chat-typing"><span></span><span></span><span></span></div>'}`;
              messagesEl.scrollTop = messagesEl.scrollHeight;
            }
          } catch {
            // ignore keepalive chunks
          }
        }
      }

      if (!fullReply.trim()) {
        fullReply = 'Tell me a little about what you want to build, or see [Services](/services/) and [Get a Proposal](/contact/).';
      }
      const displayReply = stripTrailingLinkLine(fullReply) || fullReply;
      botBubble.innerHTML = `${fullReasoning ? `<details class="chat-reasoning"><summary>Thought process</summary><p>${escapeHtml(fullReasoning)}</p></details>` : ''}${formatBotMarkdown(displayReply)}`;
      history.push({ role: 'assistant', content: fullReply });
      appendAssistantExtras(botRow, fullReply);
      setChips(nextFollowUpChips(userText, fullReply));
    } catch (err) {
      chatStatus = `error: ${err.message}`;
      botBubble.innerHTML = formatBotMarkdown(
        `I could not reach the AI assistant right now (${err.message}). Please try again in a moment, or jump straight to [Get a Proposal](/contact/).`
      );
    } finally {
      logChatInteraction({
        userMessage: userText,
        assistantReply: fullReply || chatStatus,
        pagePath: siteRoutePath(),
        deepThinking,
        latencyMs: Math.round(performance.now() - startedAt),
        status: chatStatus
      });
      busy = false;
      sendBtn.disabled = false;
      inputEl.focus();
    }
  }
}
