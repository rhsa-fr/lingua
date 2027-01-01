import type {
  AttemptResultView,
  CourseDetailView,
  CourseView,
  EnrollmentView,
  LanguageView,
  LessonView,
  LoginRequest,
  MyProgressView,
  Page,
  ProblemDetails,
  RegisterRequest,
  SubmitAttemptRequest,
  TokenPair,
  UserView,
} from "@/lib/types";

export const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8080"
).replace(/\/$/, "");

/** The only error shape raised by this module; `message` is safe for UI. */
export class ApiError extends Error {
  readonly code?: string;
  readonly status?: number;
  readonly errors?: Record<string, string[]>;

  constructor(
    message: string,
    options: { code?: string; status?: number; errors?: Record<string, string[]> } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.code = options.code;
    this.status = options.status;
    this.errors = options.errors;
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  token?: string | null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Tidak dapat menghubungi server. Coba lagi.");
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const problem = (payload ?? {}) as Partial<ProblemDetails>;
    throw new ApiError(
      problem.detail || `Permintaan gagal (${response.status}).`,
      {
        code: problem.code,
        status: response.status,
        errors: problem.errors,
      },
    );
  }

  return payload as T;
}

/** Indonesian copy for problem codes the UI can explain without guessing. */
const PROBLEM_MESSAGES: Record<string, string> = {
  unauthenticated: "Sesi kamu sudah berakhir. Silakan masuk lagi.",
  forbidden: "Kamu tidak punya izin untuk melakukan aksi ini.",
  email_not_verified: "Verifikasi emailmu dulu sebelum masuk.",
  account_locked:
    "Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi.",
  service_unavailable: "Layanan sedang tidak tersedia. Coba lagi nanti.",
  not_found: "Data yang kamu cari tidak ditemukan.",
};

const DETAIL_TRANSLATIONS: Record<string, string> = {
  "email already registered": "Email ini sudah terdaftar. Silakan masuk.",
  "enroll in the course before submitting":
    "Kamu perlu mengikuti kursus ini sebelum mengirim jawaban.",
};

function localizeDetail(detail: string): string | null {
  const normalized = detail.trim().toLowerCase();
  for (const [source, translated] of Object.entries(DETAIL_TRANSLATIONS)) {
    if (normalized === source) return translated;
  }
  return null;
}

/** Human-readable message including per-field validation errors when present. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    const fieldMessages = error.errors
      ? Object.values(error.errors).flat().filter(Boolean)
      : [];
    const codeMessage = error.code ? PROBLEM_MESSAGES[error.code] : undefined;
    const detailMessage = localizeDetail(error.message);
    const baseMessage =
      codeMessage ??
      detailMessage ??
      error.message ??
      "Permintaan gagal. Coba lagi.";
    if (fieldMessages.length > 0) {
      const detail =
        detailMessage ?? (error.message || "Periksa kembali isian formulir.");
      return `${detail} ${fieldMessages.join(" ")}`;
    }
    return baseMessage;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Terjadi kendala. Coba lagi.";
}

export function register(body: RegisterRequest): Promise<UserView> {
  return request<UserView>("/api/v1/auth/register", { method: "POST", body });
}

export function login(body: LoginRequest): Promise<TokenPair> {
  return request<TokenPair>("/api/v1/auth/login", { method: "POST", body });
}

export function logout(refreshToken: string): Promise<void> {
  return request<void>("/api/v1/auth/logout", {
    method: "POST",
    body: { refresh_token: refreshToken },
  });
}

export function me(accessToken: string): Promise<UserView> {
  return request<UserView>("/api/v1/auth/me", { token: accessToken });
}

export function languages(): Promise<Page<LanguageView>> {
  return request<Page<LanguageView>>("/api/v1/languages");
}

export function courses(
  languageId: string | null,
  accessToken: string | null,
): Promise<Page<CourseView>> {
  const query = languageId ? `?language_id=${encodeURIComponent(languageId)}` : "";
  return request<Page<CourseView>>(`/api/v1/courses${query}`, {
    token: accessToken,
  });
}

export function courseDetail(
  courseId: string,
  accessToken: string | null,
): Promise<CourseDetailView> {
  return request<CourseDetailView>(`/api/v1/courses/${encodeURIComponent(courseId)}`, {
    token: accessToken,
  });
}

export function lesson(lessonId: string): Promise<LessonView> {
  return request<LessonView>(`/api/v1/lessons/${encodeURIComponent(lessonId)}`);
}

export function enroll(courseId: string, accessToken: string): Promise<EnrollmentView> {
  return request<EnrollmentView>(
    `/api/v1/courses/${encodeURIComponent(courseId)}/enroll`,
    { method: "POST", token: accessToken },
  );
}

export function submitAttempt(
  lessonId: string,
  accessToken: string,
  body: SubmitAttemptRequest,
): Promise<AttemptResultView> {
  return request<AttemptResultView>(
    `/api/v1/lessons/${encodeURIComponent(lessonId)}/attempts`,
    { method: "POST", token: accessToken, body },
  );
}

export function myProgress(accessToken: string): Promise<MyProgressView> {
  return request<MyProgressView>("/api/v1/me/progress", { token: accessToken });
}
