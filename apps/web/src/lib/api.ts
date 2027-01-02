import {
  getSessionSnapshot,
  removeTokens,
  saveTokens,
} from "@/lib/session-store";
import type {
  AttemptResultView,
  ChangePasswordRequest,
  CourseDetailView,
  CourseView,
  EnrollmentView,
  GradeReviewRequest,
  LanguageView,
  LessonView,
  LoginRequest,
  MessageView,
  MyProgressView,
  Page,
  ProblemDetails,
  ProfileView,
  RegisterRequest,
  ResetPasswordRequest,
  ReviewCardView,
  ReviewResultView,
  ReviewSummaryView,
  SubmitAttemptRequest,
  TokenPair,
  UpdateProfileRequest,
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
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    options: {
      code?: string;
      status?: number;
      errors?: Record<string, string[]>;
      retryAfterSeconds?: number;
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.code = options.code;
    this.status = options.status;
    this.errors = options.errors;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT";
  body?: unknown;
  token?: string | null;
  skipAuthRefresh?: boolean;
}

async function send(
  path: string,
  options: RequestOptions,
  token: string | null | undefined,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  try {
    return await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Tidak dapat terhubung. Periksa koneksi internetmu lalu coba lagi.");
  }
}

function retryAfterOf(response: Response): number | undefined {
  const raw = response.headers.get("retry-after");
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

async function parseResponse<T>(response: Response): Promise<T> {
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
    const retryAfterSeconds = retryAfterOf(response);
    const suffix =
      retryAfterSeconds !== undefined && response.status === 429
        ? ` Coba lagi dalam ${retryAfterSeconds} detik.`
        : "";
    throw new ApiError(
      problem.detail || `Ada yang tidak beres. Coba lagi.${suffix}`,
      {
        code: problem.code,
        status: response.status,
        errors: problem.errors,
        retryAfterSeconds,
      },
    );
  }

  return payload as T;
}

// Single-flight refresh: rotating refresh tokens are single-use, so parallel
// 401s must share one rotation instead of racing each other into a replay.
let refreshInFlight: Promise<TokenPair | null> | null = null;

async function performRefresh(): Promise<TokenPair | null> {
  const { refreshToken } = getSessionSnapshot();
  if (!refreshToken) return null;
  try {
    const response = await send(
      "/api/v1/auth/refresh",
      {
        method: "POST",
        body: { refresh_token: refreshToken },
        skipAuthRefresh: true,
      },
      null,
    );
    const pair = await parseResponse<TokenPair>(response);
    saveTokens(pair);
    return pair;
  } catch {
    removeTokens();
    return null;
  }
}

function refreshSession(): Promise<TokenPair | null> {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  let response = await send(path, options, options.token);
  if (response.status === 401 && options.token && !options.skipAuthRefresh) {
    const pair = await refreshSession();
    if (pair) {
      response = await send(path, options, pair.access_token);
    }
  }
  return parseResponse<T>(response);
}

/** Indonesian copy for problem codes the UI can explain without guessing. */
const PROBLEM_MESSAGES: Record<string, string> = {
  unauthenticated: "Kamu sudah keluar otomatis. Silakan masuk lagi.",
  forbidden: "Kamu tidak bisa melakukan ini.",
  email_not_verified: "Konfirmasi emailmu dulu sebelum masuk.",
  account_locked:
    "Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi.",
  rate_limited: "Terlalu banyak percobaan. Coba lagi sebentar lagi.",
  invalid_token: "Tautan ini tidak valid atau sudah pernah dipakai.",
  token_expired: "Tautan ini sudah kedaluwarsa. Minta tautan baru.",
  service_unavailable: "Lingua sedang tidak bisa diakses. Coba lagi nanti.",
  not_found: "Data yang kamu cari tidak ditemukan.",
};

const DETAIL_TRANSLATIONS: Record<string, string> = {
  "email already registered": "Email ini sudah terdaftar. Silakan masuk.",
  "enroll in the course before submitting":
    "Kamu perlu mengikuti kursus ini sebelum mengirim jawaban.",
  "email is not verified": "Konfirmasi emailmu dulu sebelum masuk.",
  "is incorrect": "tidak sesuai.",
  "must be at least 12 characters": "minimal 12 karakter.",
  "must be at most 128 bytes": "maksimal 128 byte.",
  "must not be blank": "tidak boleh kosong.",
  "must not be empty": "tidak boleh kosong.",
  "must be a valid IANA timezone": "pilih zona waktu dari daftar.",
  "must be a two-letter ISO country code":
    "pakai kode negara dua huruf (contoh ID).",
  "must be a locale such as id or en-US":
    "pilih bahasa antarmuka dari daftar.",
  "must be system, light or dark": "pilih tema dari daftar.",
  "must be between 5 and 240": "harus antara 5 dan 240.",
  "must be between 0 and 500": "harus antara 0 dan 500.",
  "must be between 0 and 1000": "harus antara 0 dan 1000.",
  "must be between 1900 and 2100": "harus antara 1900 dan 2100.",
  "must be at most 80 characters": "maksimal 80 karakter.",
  "must be at most 64 characters": "maksimal 64 karakter.",
  "must be at most 1000 characters": "maksimal 1000 karakter.",
  "review card is suspended": "Kartu ini sedang ditunda.",
  "review card is not due yet": "Kartu ini belum waktunya diulang.",
  "review card was not found": "Kartu kosakata tidak ditemukan.",
};

const FIELD_LABELS: Record<string, string> = {
  display_name: "Nama tampilan",
  bio: "Bio",
  country_code: "Kode negara",
  birth_year: "Tahun lahir",
  timezone: "Zona waktu",
  daily_goal_minutes: "Target harian",
  new_cards_per_day: "Kartu baru per hari",
  review_cards_per_day: "Batas kartu diulang per hari",
  ui_locale: "Bahasa antarmuka",
  theme: "Tema",
  current_password: "Kata sandi saat ini",
  new_password: "Kata sandi baru",
  password: "Kata sandi",
  token: "Tautan",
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
      ? Object.entries(error.errors)
          .flatMap(([field, messages]) => {
            const label = FIELD_LABELS[field] ?? field;
            return messages
              .filter(Boolean)
              .map((message) => `${label}: ${localizeDetail(message) ?? message}`);
          })
          .filter(Boolean)
      : [];
    const codeMessage = error.code ? PROBLEM_MESSAGES[error.code] : undefined;
    const detailMessage = localizeDetail(error.message);
    const baseMessage =
      codeMessage ??
      detailMessage ??
      error.message ??
      "Ada yang tidak beres. Coba lagi.";
    if (fieldMessages.length > 0) {
      const detail =
        detailMessage ??
        codeMessage ??
        (error.message || "Periksa kembali isian formulir.");
      return `${detail} ${fieldMessages.join(" ")}`;
    }
    if (
      error.retryAfterSeconds !== undefined &&
      (error.code === "rate_limited" || error.code === "account_locked") &&
      !baseMessage.includes("detik")
    ) {
      return `${baseMessage} Coba lagi dalam ${error.retryAfterSeconds} detik.`;
    }
    return baseMessage;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Terjadi kendala. Coba lagi.";
}

export function register(body: RegisterRequest): Promise<UserView> {
  return request<UserView>("/api/v1/auth/register", { method: "POST", body });
}

export function verifyEmail(token: string): Promise<UserView> {
  return request<UserView>("/api/v1/auth/verify-email", {
    method: "POST",
    body: { token },
  });
}

export function resendVerification(email: string): Promise<MessageView> {
  return request<MessageView>("/api/v1/auth/resend-verification", {
    method: "POST",
    body: { email },
  });
}

export function forgotPassword(email: string): Promise<MessageView> {
  return request<MessageView>("/api/v1/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export function resetPassword(body: ResetPasswordRequest): Promise<void> {
  return request<void>("/api/v1/auth/reset-password", {
    method: "POST",
    body,
  });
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

export function profile(accessToken: string): Promise<ProfileView> {
  return request<ProfileView>("/api/v1/me/profile", { token: accessToken });
}

export function updateProfile(
  accessToken: string,
  body: UpdateProfileRequest,
): Promise<ProfileView> {
  return request<ProfileView>("/api/v1/me/profile", {
    method: "PUT",
    token: accessToken,
    body,
  });
}

export function changePassword(
  accessToken: string,
  body: ChangePasswordRequest,
): Promise<void> {
  return request<void>("/api/v1/me/password", {
    method: "POST",
    token: accessToken,
    body,
  });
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

export function reviewSummary(accessToken: string): Promise<ReviewSummaryView> {
  return request<ReviewSummaryView>("/api/v1/review/summary", {
    token: accessToken,
  });
}

export function reviewDue(
  accessToken: string,
  page = 1,
  pageSize = 50,
): Promise<Page<ReviewCardView>> {
  return request<Page<ReviewCardView>>(
    `/api/v1/review/due?page=${page}&page_size=${pageSize}`,
    { token: accessToken },
  );
}

export function suspendedReviewCards(
  accessToken: string,
  page = 1,
  pageSize = 50,
): Promise<Page<ReviewCardView>> {
  return request<Page<ReviewCardView>>(
    `/api/v1/review/suspended?page=${page}&page_size=${pageSize}`,
    { token: accessToken },
  );
}

export function gradeReview(
  accessToken: string,
  cardId: string,
  body: GradeReviewRequest,
): Promise<ReviewResultView> {
  return request<ReviewResultView>(
    `/api/v1/review/${encodeURIComponent(cardId)}/grade`,
    { method: "POST", token: accessToken, body },
  );
}

export function suspendReviewCard(
  accessToken: string,
  cardId: string,
): Promise<void> {
  return request<void>(
    `/api/v1/review/${encodeURIComponent(cardId)}/suspend`,
    { method: "POST", token: accessToken },
  );
}

export function resumeReviewCard(
  accessToken: string,
  cardId: string,
): Promise<void> {
  return request<void>(
    `/api/v1/review/${encodeURIComponent(cardId)}/resume`,
    { method: "POST", token: accessToken },
  );
}
