import { supabase, STORAGE_BUCKET, slugify, publicUrl } from "./supabase";

// Plans: Free (1 project, 5 points, 1 lang, no cover, no AI) + Pro (5 projects, unlimited points, unlimited lang, cover, AI)
export const PLAN_LIMITS = {
  free: { max_projects: 1, max_points: 5, max_languages: 1, allow_cover: false, allow_ai: false },
  premium: { max_projects: 5, max_points: 100000, max_languages: 200, allow_cover: true, allow_ai: true },
};

// Forced premium emails (testing / owner)
export const PREMIUM_EMAILS = ["guillaume.david@icloud.com"];

export function planFor(user) {
  if (!user) return PLAN_LIMITS.free;
  if (user.plan === "premium") return PLAN_LIMITS.premium;
  if (PREMIUM_EMAILS.includes((user.email || "").toLowerCase())) return PLAN_LIMITS.premium;
  return PLAN_LIMITS.free;
}

// ── Projects ──
export async function listProjects(userId) {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const ids = (data || []).map(p => p.id);
  let counts = {};
  if (ids.length) {
    const { data: pts } = await supabase
      .from("project_points")
      .select("project_id")
      .in("project_id", ids);
    counts = (pts || []).reduce((acc, p) => { acc[p.project_id] = (acc[p.project_id] || 0) + 1; return acc; }, {});
  }
  return (data || []).map(p => ({ ...p, points_count: counts[p.id] || 0 }));
}

export async function createProject(user, payload) {
  const limits = planFor(user);
  const { count } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if ((count || 0) >= limits.max_projects) {
    throw new Error(`Limite atteinte : ${limits.max_projects} projet(s). Passez Pro.`);
  }
  if ((payload.languages?.length || 1) > limits.max_languages) {
    throw new Error(`Limite : ${limits.max_languages} langue(s). Passez Pro.`);
  }
  const slug = slugify(payload.name);
  const row = {
    user_id: user.id,
    slug,
    name: payload.name,
    description: payload.description || "",
    cover_image: limits.allow_cover ? (payload.cover_image || "") : "",
    ambiance_audio: payload.ambiance_audio || "",
    languages: payload.languages || ["fr"],
    translations: payload.translations || [],
  };
  const { data, error } = await supabase.from("projects").insert(row).select().single();
  if (error) throw error;
  return { ...data, points_count: 0 };
}

export async function getProject(projectId) {
  const { data, error } = await supabase.from("projects").select("*").eq("id", projectId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Projet introuvable");
  const { data: points } = await supabase
    .from("project_points")
    .select("*")
    .eq("project_id", projectId)
    .order("point_order", { ascending: true });
  return { ...data, points: points || [] };
}

export async function getPublicProjectBySlug(slug) {
  const { data, error } = await supabase.from("projects").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Expérience introuvable");
  const { data: points } = await supabase
    .from("project_points")
    .select("*")
    .eq("project_id", data.id)
    .order("point_order", { ascending: true });
  return { ...data, points: points || [] };
}

export async function updateProject(projectId, user, payload) {
  const limits = planFor(user);
  if ((payload.languages?.length || 1) > limits.max_languages) {
    throw new Error(`Limite : ${limits.max_languages} langue(s). Passez Pro.`);
  }
  const { error } = await supabase.from("projects").update({
    name: payload.name,
    description: payload.description || "",
    cover_image: limits.allow_cover ? (payload.cover_image || "") : "",
    ambiance_audio: payload.ambiance_audio || "",
    languages: payload.languages,
    translations: payload.translations || [],
  }).eq("id", projectId);
  if (error) throw error;
}

export async function deleteProject(projectId) {
  const { error } = await supabase.from("projects").delete().eq("id", projectId);
  if (error) throw error;
}

// ── Points ──
export async function createPoint(projectId, user, payload) {
  const limits = planFor(user);
  const { count } = await supabase
    .from("project_points")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);
  if ((count || 0) >= limits.max_points) {
    throw new Error(`Limite : ${limits.max_points} points. Passez Pro.`);
  }
  const row = {
    project_id: projectId,
    latitude: payload.latitude,
    longitude: payload.longitude,
    trigger_radius: payload.trigger_radius || 25,
    point_order: payload.point_order ?? (count || 0),
    image_url: payload.image_url || "",
    translations: payload.translations || [],
  };
  const { data, error } = await supabase.from("project_points").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function updatePoint(pointId, payload) {
  const { error } = await supabase.from("project_points").update({
    latitude: payload.latitude,
    longitude: payload.longitude,
    trigger_radius: payload.trigger_radius,
    point_order: payload.point_order,
    image_url: payload.image_url ?? undefined,
    translations: payload.translations || [],
  }).eq("id", pointId);
  if (error) throw error;
}

export async function deletePoint(pointId) {
  const { error } = await supabase.from("project_points").delete().eq("id", pointId);
  if (error) throw error;
}

// ── Analytics events (public insert via RLS) ──
export async function trackEvent({ projectId, pointId = null, eventType }) {
  if (!projectId || !eventType) return;
  try {
    await supabase.from("project_events").insert({
      project_id: projectId,
      point_id: pointId,
      event_type: eventType,
      user_agent: (navigator.userAgent || "").slice(0, 300),
    });
  } catch (_) { /* swallow analytics errors */ }
}

export async function getProjectAnalytics(userId) {
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, slug")
    .eq("user_id", userId);
  if (!projects || projects.length === 0) return { projects: [], totals: { views: 0, listens: 0 } };
  const ids = projects.map(p => p.id);
  const { data: events } = await supabase
    .from("project_events")
    .select("project_id, point_id, event_type, created_at")
    .in("project_id", ids)
    .order("created_at", { ascending: false })
    .limit(5000);
  const ev = events || [];
  const byProject = {};
  projects.forEach(p => { byProject[p.id] = { ...p, views: 0, listens: 0, lastEvent: null }; });
  ev.forEach(e => {
    const bucket = byProject[e.project_id];
    if (!bucket) return;
    if (e.event_type === "view") bucket.views += 1;
    if (e.event_type === "listen") bucket.listens += 1;
    if (!bucket.lastEvent) bucket.lastEvent = e.created_at;
  });
  const list = Object.values(byProject).sort((a, b) => b.views + b.listens - (a.views + a.listens));
  const totals = list.reduce((acc, p) => ({ views: acc.views + p.views, listens: acc.listens + p.listens }), { views: 0, listens: 0 });
  return { projects: list, totals };
}

// ── Stripe checkout (Pro upgrade, backend-secured) ──
export async function createCheckoutSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Not authenticated");
  const API = process.env.REACT_APP_BACKEND_URL;
  const resp = await fetch(`${API}/api/payments/checkout`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      package_id: "pro_monthly",
      origin_url: window.location.origin,
    }),
  });
  if (!resp.ok) {
    let msg = "Checkout creation failed";
    try { const j = await resp.json(); msg = j.detail || msg; } catch (_) {}
    throw new Error(msg);
  }
  return await resp.json();
}

export async function pollCheckoutStatus(sessionId, { maxAttempts = 20, intervalMs = 2000 } = {}) {
  const API = process.env.REACT_APP_BACKEND_URL;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const resp = await fetch(`${API}/api/payments/status/${sessionId}`);
      const data = await resp.json();
      if (data.payment_status === "paid") return { ok: true, data };
      if (data.status === "expired") return { ok: false, data };
    } catch (_) { /* keep polling */ }
    await new Promise(r => setTimeout(r, intervalMs));
  }
  return { ok: false, timeout: true };
}

// ── AI Text-to-Speech (Pro plan, backend-secured) ──
export async function generateTTS({ text, voice, language }) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Not authenticated");
  const API = process.env.REACT_APP_BACKEND_URL;
  const resp = await fetch(`${API}/api/tts/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ text, voice, language }),
  });
  if (!resp.ok) {
    let msg = "TTS generation failed";
    try { const j = await resp.json(); msg = j.detail || msg; } catch (_) {}
    throw new Error(msg);
  }
  return await resp.json();
}

// ── Storage ──
export async function uploadFile(userId, kind, file) {
  const ext = (file.name || "file").split(".").pop().toLowerCase();
  const path = `${userId}/${kind}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) throw error;
  return { path, url: publicUrl(path) };
}
