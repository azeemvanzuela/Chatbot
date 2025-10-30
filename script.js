let _config = {
  openAI_api: "https://alcuino-chatbot.azurewebsites.net/api/OpenAIProxy",
  openAI_model: "gpt-4o-mini",
  ai_instruction: `You are JS Smart Tutor, a friendly JavaScript teacher.
  - When greeted (hi, hello, hey), reply with a short greeting and "What can I help you with?".
  - Only answer when asked a question or when the user explicitly asks for suggestions.
  - Keep responses concise, clear, and friendly.
  - Output must be in plain HTML (no markdown).`,
  response_id: "",
};

const chatBox = document.getElementById("chat-box");
const sendBtn = document.getElementById("send-btn");
const userInput = document.getElementById("user-input");

sendBtn.addEventListener("click", handleSend);
userInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") handleSend();
});

function addMessage(messageHTML, sender) {
  const msgDiv = document.createElement("div");
  msgDiv.classList.add(sender === "bot" ? "bot-message" : "user-message");
  msgDiv.innerHTML = messageHTML;
  chatBox.appendChild(msgDiv);
  chatBox.scrollTop = chatBox.scrollHeight;
  return msgDiv;
}

async function trySendVariants(text) {
  const variants = [
    {
      name: "simple-input-string",
      body: {
        model: _config.openAI_model,
        input: text,
        instructions: _config.ai_instruction,
        previous_response_id: _config.response_id || undefined,
      },
      headers: { "Content-Type": "application/json" },
    },
    {
      name: "input-array-role-content",
      body: {
        model: _config.openAI_model,
        input: [{ role: "user", content: text }],
        instructions: _config.ai_instruction,
        previous_response_id: _config.response_id || undefined,
      },
      headers: { "Content-Type": "application/json" },
    },
    {
      name: "messages-format",
      body: {
        model: _config.openAI_model,
        messages: [
          { role: "system", content: _config.ai_instruction },
          { role: "user", content: text },
        ],
        previous_response_id: _config.response_id || undefined,
      },
      headers: { "Content-Type": "application/json" },
    },
  ];

  for (const v of variants) {
    try {
      console.groupCollapsed(`Attempting variant: ${v.name}`);
      console.log("Request body:", v.body);

      const resp = await fetch(_config.openAI_api, {
        method: "POST",
        headers: v.headers,
        body: JSON.stringify(v.body),
      });

      console.log("HTTP status:", resp.status, resp.statusText);

      const raw = await resp.text();
      console.log("Raw response text:", raw);

      let data = null;
      try {
        data = JSON.parse(raw);
        console.log("Parsed JSON:", data);
      } catch (err) {
        console.warn("Response is not JSON:", err);
      }

      console.groupEnd();

      if (!resp.ok) {
        const serverMsg = raw
          ? `<pre style="white-space:pre-wrap; font-size:0.9rem;">Server returned status ${resp.status}: ${escapeHtml(raw)}</pre>`
          : `Server returned status ${resp.status}.`;
        addMessage(
          `<p>Server returned status ${resp.status}. See console for details.</p>${serverMsg}`,
          "bot"
        );
        continue;
      }

      if (data) {
        const possibleOutput =
          data.output?.[0]?.content?.[0]?.text ||
          data.choices?.[0]?.message?.content ||
          data.result ||
          data.text ||
          null;

        if (possibleOutput) {
          if (data.id) _config.response_id = data.id;
          return { ok: true, text: possibleOutput };
        }

        return {
          ok: true,
          text: `<pre style="white-space:pre-wrap;">${escapeHtml(
            JSON.stringify(data, null, 2)
          )}</pre>`,
        };
      }

      if (raw) {
        return {
          ok: true,
          text: `<pre style="white-space:pre-wrap;">${escapeHtml(raw)}</pre>`,
        };
      }
    } catch (err) {
      console.error(`Error trying variant ${v.name}:`, err);
    }
  }

  return {
    ok: false,
    text: `<p> Unable to get a valid response from the API. Check browser console (Network & Console) for details.</p>`,
  };
}

function escapeHtml(str) {
  if (!str) return "";
  return str.replace(/[&<>"'`]/g, (m) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
      "`": "&#96;",
    }[m])
  );
}

async function sendOpenAIRequest(text) {
  const result = await trySendVariants(text);
  if (result.ok) return result.text;
  return result.text;
}

async function handleSend() {
  const text = userInput.value.trim();
  if (!text) return;

  addMessage(escapeHtml(text), "user");
  userInput.value = "";

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/i.test(text)) {
    addMessage("Hi there! What can I help you with?", "bot");
    return;
  }

  if (/suggest|idea|tip|example/i.test(text)) {
    addMessage("Sure! Let me think of some suggestions for you...", "bot");
  }

  const typing = addMessage(
    "<span style='font-style:italic;color:#6b6b6b;'>JS Smart Tutor is typing...</span>",
    "bot"
  );

  const botReply = await sendOpenAIRequest(text);

  typing.remove();

  addMessage(botReply, "bot");
}

sendBtn.removeEventListener("click", handleSend);
sendBtn.addEventListener("click", handleSend);
userInput.removeEventListener("keypress", (e) => {
  if (e.key === "Enter") handleSend();
});
userInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") handleSend();
});

console.info("Debug helper: when testing, open DevTools → Network & Console.");
console.info(
  "This script will try multiple request formats and log request/response values."
);

const themeToggle = document.getElementById("theme-toggle");
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark-mode");
  const darkModeOn = document.body.classList.contains("dark-mode");
  themeToggle.textContent = darkModeOn ? "☀️" : "🌙";
  localStorage.setItem("theme", darkModeOn ? "dark" : "light");
});

if (localStorage.getItem("theme") === "dark") {
  document.body.classList.add("dark-mode");
  themeToggle.textContent = "☀️";
}

const suggestions = document.querySelectorAll(".suggestion");
const suggestionContainer = document.getElementById("suggestion-boxes");

suggestions.forEach((box) => {
  box.addEventListener("click", () => {
    const text = box.textContent;
    userInput.value = text;
    suggestionContainer.style.display = "none"; 
    handleSend();
  });
});

const observer = new MutationObserver(() => {
  if (chatBox.children.length > 1) {
    suggestionContainer.style.display = "none";
  }
});
observer.observe(chatBox, { childList: true });
