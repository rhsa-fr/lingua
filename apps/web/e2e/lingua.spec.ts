import { test, expect, type Browser, type Page } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8081";
const API_URL = process.env.E2E_API_URL ?? "http://127.0.0.1:8080";
const DEMO_EMAIL = process.env.E2E_DEMO_EMAIL ?? "demo@lingua.local";
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "lingua-demo-pass-2026";

const ACCESS_KEY = "lingua.access_token";
const REFRESH_KEY = "lingua.refresh_token";

const ARABIC_NUMBERS_LESSON = "018f0000-0000-7000-8000-000000000410";
const JAPANESE_INTRO_LESSON = "018f0000-0000-7000-8000-000000000402";
const KOREAN_NUMBERS_LESSON = "018f0000-0000-7000-8000-000000000406";

/** Developer-facing wording that must never reach learner UI copy. */
const JARGON_PATTERN =
  /\b(server|backend|frontend|SM-2|SRS|XP|streak|review|password|API|RTL|LTR|REST|JSON|endpoint)\b|jatuh tempo|kuota|ditangguhkan/i;

interface SessionTokens {
  access_token: string;
  refresh_token: string;
}

let tokens: SessionTokens;

test.beforeAll(async () => {
  const response = await fetch(`${API_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
  });
  if (!response.ok) {
    throw new Error(
      `Demo login failed (${response.status}). Is the API running at ${API_URL} with the dev seed?`,
    );
  }
  tokens = (await response.json()) as SessionTokens;
});

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function expectNoOverflow(page: Page) {
  // Wait for finite entrance animations (fade/slide/rise) to settle before
  // measuring; infinite decorative loops are clipped and keep their layout.
  await page.evaluate(async () => {
    const running = document.getAnimations().filter((animation) => {
      if (animation.playState !== "running") return false;
      const timing = animation.effect?.getComputedTiming();
      return timing !== undefined && timing.iterations !== Infinity;
    });
    await Promise.all(
      running.map((animation) => animation.finished.catch(() => undefined)),
    );
  });
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow: scrollWidth ${metrics.scrollWidth} > viewport ${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function expectEverydayCopy(page: Page) {
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(JARGON_PATTERN);
}

async function newAuthedPage(
  browser: Browser,
  options: { width: number; height: number; reducedMotion?: "reduce" | "no-preference" },
) {
  const context = await browser.newContext({
    viewport: { width: options.width, height: options.height },
    reducedMotion: options.reducedMotion,
    storageState: {
      cookies: [],
      origins: [
        {
          origin: BASE_URL,
          localStorage: [
            { name: ACCESS_KEY, value: tokens.access_token },
            { name: REFRESH_KEY, value: tokens.refresh_token },
          ],
        },
      ],
    },
  });
  const page = await context.newPage();
  const errors = trackErrors(page);
  return { context, page, errors };
}

async function answerIfEnrollNotice(page: Page) {
  // The lesson page loads course detail asynchronously to decide whether the
  // inline enroll notice is required; wait for that request before checking.
  await page.waitForLoadState("networkidle");
  const enrollButton = page.getByRole("button", { name: "Ikuti kursus" });
  if (await enrollButton.isVisible().catch(() => false)) {
    await enrollButton.click();
    await expect(enrollButton).toBeHidden();
  }
}

test.describe.configure({ mode: "serial" });

test("public pages use everyday copy, stay within the viewport, and log no errors", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 800 },
  });
  const page = await context.newPage();
  const errors = trackErrors(page);

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Penilaian jujur, tanpa tebak-tebakan." }),
  ).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/catalog");
  await expect(
    page.getByRole("heading", { name: /Pilih bahasa, mulai petualangan\./ }),
  ).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Lupa kata sandi?" })).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/register");
  await expect(page.getByRole("button", { name: /Daftar/ }).first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/forgot-password");
  await expect(page.getByText("Lupa kata sandi?").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/review");
  await expect(
    page.getByRole("heading", { name: "Masuk untuk mengulang kosakata" }),
  ).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Kamu belum masuk" }),
  ).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/tidak-ada-halaman-ini");
  await expect(page.getByText("Halaman tidak ditemukan").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expectNoOverflow(page);
  await expect(page.getByText("Penilaian jujur, tanpa tebak-tebakan.")).toBeVisible();

  // The intentional /tidak-ada-halaman-ini visit logs the expected 404 document.
  expect(errors.filter((entry) => !entry.includes("status of 404"))).toEqual([]);
  await context.close();
});

test("reduced-motion preference disables decorative animations", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = trackErrors(page);

  await page.goto("/");
  await expect(page.getByText("Penilaian jujur, tanpa tebak-tebakan.")).toBeVisible();

  const motion = await page.evaluate(() => {
    const marquee = document.querySelector(".animate-marquee");
    const blob = document.querySelector(".animate-blob");
    const float = document.querySelector(".animate-float");
    return {
      prefersReduce: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      marquee: marquee ? getComputedStyle(marquee).animationName : "missing",
      blob: blob ? getComputedStyle(blob).animationName : "missing",
      floatDuration: float
        ? parseFloat(getComputedStyle(float).animationDuration)
        : 0,
    };
  });
  expect(motion.prefersReduce).toBe(true);
  expect(motion.marquee).toBe("none");
  expect(motion.blob).toBe("none");
  expect(motion.floatDuration).toBeLessThan(0.01);

  await page.goto("/catalog");
  const riseAnimation = await page
    .locator(".animate-rise")
    .first()
    .evaluate((element) => getComputedStyle(element).animationName);
  expect(riseAnimation).toBe("none");
  await expectNoOverflow(page);

  expect(errors).toEqual([]);
  await context.close();
});

test("demo account login opens dashboard, settings, and vocabulary pages with new copy", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  const errors = trackErrors(page);

  await page.goto("/login");
  await page.getByPlaceholder("nama@contoh.com").fill(DEMO_EMAIL);
  await page.getByPlaceholder("Masukkan kata sandi").fill(DEMO_PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL("**/dashboard");

  await expect(page.getByRole("heading", { name: /^Halo,/ })).toBeVisible();
  await expect(page.getByText("Hari beruntun").first()).toBeVisible();
  await expect(page.getByText("Total poin").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.goto("/settings");
  await expect(
    page.getByRole("heading", { name: "Profil & pengaturan" }),
  ).toBeVisible();
  await expect(page.getByText("Kata sandi saat ini").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto("/review");
  await expect(
    page.getByRole("heading", { name: "Ulangi kosakata" }),
  ).toBeVisible();
  await expect(page.getByText("Perlu diulang").first()).toBeVisible();
  await expect(page.getByText("Diulang hari ini").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await expect(page.getByRole("navigation", { name: "Navigasi cepat ponsel" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Navigasi cepat ponsel" }).getByRole("link", { name: "Kosakata" }),
  ).toBeVisible();
  await expect(
    page.getByText("Hari beruntun").filter({ visible: true }).first(),
  ).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await expectNoOverflow(page);

  expect(errors).toEqual([]);
  await context.close();
});

test("Arabic RTL lesson renders match_pairs and order_tokens in RTL and completes", async ({
  browser,
}) => {
  const { context, page, errors } = await newAuthedPage(browser, {
    width: 390,
    height: 844,
  });

  await page.goto(`/lesson/${ARABIC_NUMBERS_LESSON}`);
  await expect(
    page.getByText("Pasangkan setiap angka Arab dengan angkanya."),
  ).toBeVisible();

  const arabicTerm = page
    .locator('[dir="rtl"][lang="ar"]')
    .filter({ hasText: "واحد" })
    .first();
  await expect(arabicTerm).toBeVisible();
  await expect(arabicTerm).toHaveAttribute("dir", "rtl");
  await expect(arabicTerm).toHaveAttribute("lang", "ar");
  await expectNoOverflow(page);

  const selects = page.locator("main select");
  await expect(selects).toHaveCount(5);
  await selects.nth(0).selectOption({ label: "1" });
  await selects.nth(1).selectOption({ label: "2" });
  await selects.nth(2).selectOption({ label: "3" });
  await selects.nth(3).selectOption({ label: "4" });
  await selects.nth(4).selectOption({ label: "5" });
  await expect(page.getByText("5 dari 5 pasangan")).toBeVisible();
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(
    page.getByText("Tulis angka 5 dalam romanisasi Arab."),
  ).toBeVisible();
  await page.getByPlaceholder("Tulis jawaban di sini").fill("khamsah");
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(
    page.getByText("Urutkan angka dari 1 sampai 5 dalam bahasa Arab."),
  ).toBeVisible();
  for (const label of ["واحد", "اثنان", "ثلاثة", "أربعة", "خمسة"]) {
    await page.getByRole("button", { name: `Tambahkan ${label}` }).click();
  }
  const ordered = page.getByRole("list", { name: "Susunan kata jawabanmu" });
  await expect(ordered.locator('[dir="rtl"][lang="ar"]')).toHaveCount(5);
  await expectNoOverflow(page);

  await page.getByRole("button", { name: "Kirim jawaban" }).click();
  await expect(page.getByRole("heading", { name: "Pelajaran selesai!" })).toBeVisible();
  await expect(page.getByText("Lulus", { exact: true })).toBeVisible();
  await expect(page.getByText("3/3 benar").first()).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Ulangi kosakata" }).first(),
  ).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.setViewportSize({ width: 320, height: 800 });
  await expectNoOverflow(page);

  expect(errors).toEqual([]);
  await context.close();
});

test("Japanese lesson completes all four exercise types at 320px", async ({
  browser,
}) => {
  const { context, page, errors } = await newAuthedPage(browser, {
    width: 320,
    height: 800,
  });

  await page.goto(`/lesson/${JAPANESE_INTRO_LESSON}`);
  await expect(page.getByText("Apa arti 私?")).toBeVisible();
  await answerIfEnrollNotice(page);
  await expectNoOverflow(page);

  await page.getByText("Saya", { exact: true }).click();
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(
    page.getByText('Tulis "nama" dalam romanisasi Jepang.'),
  ).toBeVisible();
  await page.getByPlaceholder("Tulis jawaban di sini").fill("namae");
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(page.getByText("Apa arti 学生?")).toBeVisible();
  await page.getByText("Pelajar", { exact: true }).click();
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(
    page.getByText("Pasangkan setiap kata Jepang dengan artinya."),
  ).toBeVisible();
  const selects = page.locator("main select");
  await expect(selects).toHaveCount(3);
  await selects.nth(0).selectOption({ label: "Saya" });
  await selects.nth(1).selectOption({ label: "Nama" });
  await selects.nth(2).selectOption({ label: "Pelajar" });
  await expectNoOverflow(page);
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(
    page.getByText('Susun kalimat "Saya adalah pelajar." dalam bahasa Jepang.'),
  ).toBeVisible();
  for (const label of ["私", "は", "学生", "です"]) {
    await page.getByRole("button", { name: `Tambahkan ${label}` }).click();
  }
  const japaneseTokens = page
    .getByRole("list", { name: "Susunan kata jawabanmu" })
    .locator('[lang="ja"]');
  await expect(japaneseTokens).toHaveCount(4);
  await expectNoOverflow(page);
  await page.getByRole("button", { name: "Kirim jawaban" }).click();

  await expect(page.getByRole("heading", { name: "Pelajaran selesai!" })).toBeVisible();
  await expect(page.getByText("Lulus", { exact: true })).toBeVisible();
  await expect(page.getByText("5/5 benar").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expectNoOverflow(page);

  expect(errors).toEqual([]);
  await context.close();
});

test("Korean lesson renders Korean tokens and completes", async ({ browser }) => {
  const { context, page, errors } = await newAuthedPage(browser, {
    width: 390,
    height: 844,
  });

  await page.goto(`/lesson/${KOREAN_NUMBERS_LESSON}`);
  await expect(page.getByText("Angka 3 dalam bahasa Korea adalah...")).toBeVisible();
  await answerIfEnrollNotice(page);

  const options = page.locator('label:has(input[type="radio"])');
  await expect(options).toHaveCount(3);
  await options.nth(0).click();
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(page.getByText("하나 adalah angka...")).toBeVisible();
  const numberOptions = page.locator('label:has(input[type="radio"])');
  await expect(numberOptions).toHaveCount(3);
  await numberOptions.nth(0).click();
  await page.getByRole("button", { name: "Lanjut" }).click();

  await expect(
    page.getByText("Urutkan angka dari 1 sampai 5 dalam bahasa Korea."),
  ).toBeVisible();
  for (const label of ["하나", "둘", "셋", "넷", "다섯"]) {
    await page.getByRole("button", { name: `Tambahkan ${label}` }).click();
  }
  const koreanTokens = page
    .getByRole("list", { name: "Susunan kata jawabanmu" })
    .locator('[lang="ko"]');
  await expect(koreanTokens).toHaveCount(5);
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.getByRole("button", { name: "Kirim jawaban" }).click();
  await expect(page.getByRole("heading", { name: "Pelajaran selesai!" })).toBeVisible();
  await expect(page.getByText("Lulus", { exact: true })).toBeVisible();
  await expect(page.getByText("3/3 benar").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  expect(errors).toEqual([]);
  await context.close();
});

test("vocabulary review page reveals and grades a card with everyday labels", async ({
  browser,
}) => {
  const { context, page, errors } = await newAuthedPage(browser, {
    width: 390,
    height: 844,
  });

  await page.goto("/review");
  await expect(
    page.getByRole("heading", { name: "Ulangi kosakata" }),
  ).toBeVisible();
  await expect(page.getByText("Jadwal otomatis").first()).toBeVisible();
  await expect(page.getByText("Perlu diulang").first()).toBeVisible();
  await expectEverydayCopy(page);
  await expectNoOverflow(page);

  const reveal = page.getByRole("button", { name: "Tampilkan arti" });
  if (await reveal.isVisible().catch(() => false)) {
    await reveal.click();
    await expect(
      page.getByRole("group", { name: "Pilih seberapa mudah kamu mengingatnya" }),
    ).toBeVisible();
    const card = page.locator("section[aria-label='Kartu kosakata'] article");
    await expect(card.locator("img, svg").first()).toBeVisible();
    await page.getByRole("button", { name: /Bagus/ }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Tersimpan" })
        .or(page.getByText("Latihan hari ini selesai", { exact: true })),
    ).toBeVisible();
  }

  await expectEverydayCopy(page);
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await expectNoOverflow(page);

  expect(errors).toEqual([]);
  await context.close();
});
