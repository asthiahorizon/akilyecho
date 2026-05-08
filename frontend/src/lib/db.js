import { supabase, STORAGE_BUCKET, slugify, publicUrl } from "./supabase";

// ── Plan limits ──
export const PLAN_LIMITS = {
  free: { max_projects: 1, max_points: 5, max_languages: 1 },
  premium: { max_projects: 10000, max_points: 10000, max_languages: 200 },
};

export function planFor(user) {
  return user?.plan === "premium" ? PLAN_LIMITS.premium : PLAN_LIMITS.free;
}

// ── Projects ──
export async function listProjects(userId) {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  // count points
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

export async function createProject(userId, plan, payload) {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const { count } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if ((count || 0) >= limits.max_projects) {
    throw new Error(`Limite atteinte : ${limits.max_projects} projet(s). Passez Premium.`);
  }
  if ((payload.languages?.length || 1) > limits.max_languages) {
    throw new Error(`Limite : ${limits.max_languages} langue(s). Passez Premium.`);
  }
  const slug = slugify(payload.name);
  const row = {
    user_id: userId,
    slug,
    name: payload.name,
    description: payload.description || "",
    cover_image: payload.cover_image || "",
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

export async function updateProject(projectId, plan, payload) {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  if ((payload.languages?.length || 1) > limits.max_languages) {
    throw new Error(`Limite : ${limits.max_languages} langue(s). Passez Premium.`);
  }
  const { error } = await supabase.from("projects").update({
    name: payload.name,
    description: payload.description || "",
    cover_image: payload.cover_image || "",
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
export async function createPoint(projectId, plan, payload) {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const { count } = await supabase
    .from("project_points")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);
  if ((count || 0) >= limits.max_points) {
    throw new Error(`Limite : ${limits.max_points} points. Passez Premium.`);
  }
  const row = {
    project_id: projectId,
    latitude: payload.latitude,
    longitude: payload.longitude,
    trigger_radius: payload.trigger_radius || 25,
    point_order: payload.point_order ?? (count || 0),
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
    translations: payload.translations || [],
  }).eq("id", pointId);
  if (error) throw error;
}

export async function deletePoint(pointId) {
  const { error } = await supabase.from("project_points").delete().eq("id", pointId);
  if (error) throw error;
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
