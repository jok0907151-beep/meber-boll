export type LineMessage =
  | { type: "text"; text: string }
  | { type: "flex"; altText: string; contents: Record<string, unknown> };

const API_BASE = "https://api.line.me/v2/bot";

function authHeaders() {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) throw new Error("Missing LINE_CHANNEL_ACCESS_TOKEN");
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function replyMessage(replyToken: string, messages: LineMessage[]) {
  const res = await fetch(`${API_BASE}/message/reply`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ replyToken, messages: messages.slice(0, 5) }),
  });
  if (!res.ok) throw new Error(`LINE reply failed: ${res.status} ${await res.text()}`);
}

export async function pushMessage(to: string, messages: LineMessage[]) {
  const res = await fetch(`${API_BASE}/message/push`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ to, messages: messages.slice(0, 5) }),
  });
  if (!res.ok) throw new Error(`LINE push failed: ${res.status} ${await res.text()}`);
}

export async function multicastMessage(toList: string[], messages: LineMessage[]) {
  if (toList.length === 0) return;
  const headers = authHeaders();
  const payloadMessages = messages.slice(0, 5);
  for (let i = 0; i < toList.length; i += 500) {
    const chunk = toList.slice(i, i + 500);
    const res = await fetch(`${API_BASE}/message/multicast`, {
      method: "POST",
      headers,
      body: JSON.stringify({ to: chunk, messages: payloadMessages }),
    });
    if (!res.ok) throw new Error(`LINE multicast failed: ${res.status} ${await res.text()}`);
  }
}

export async function getUserProfile(userId: string): Promise<{ displayName?: string } | null> {
  const res = await fetch(`${API_BASE}/profile/${userId}`, { headers: authHeaders() });
  if (!res.ok) return null;
  return res.json();
}
