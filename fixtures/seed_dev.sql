-- Development seed for the catalog slice. NOT production data.
--
-- Run explicitly against the development database only:
--   psql "$env:DATABASE_URL" -f fixtures/seed_dev.sql
-- or pipe it through the app's migrator in a later slice. Every statement is
-- idempotent (fixed UUIDs + ON CONFLICT DO NOTHING), so re-running is safe.
--
-- Sources: docs/01-product/product-requirements.md §6 (content model) and
-- docs/03-database/database-design.md §10.3-10.4. Answers are deliberately
-- simple beginner material, not user-supplied content.

-- Dev-only demo account so the learner UI is usable before SMTP is wired.
-- Password: lingua-demo-pass-2026 (hash generated with the app's Argon2id params).
INSERT INTO users (id, email, password_hash, status, email_verified_at)
VALUES (
    '018f0000-0000-7000-8000-000000000901',
    'demo@lingua.local',
    '$argon2id$v=19$m=19456,t=2,p=1$X7B//pcHGBoY91wnmBOFzw$tF6ErG+TwKmL9p48pQHShx0AxENCvilghK9i1Ov+ah4',
    'active',
    now()
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_profiles (user_id, display_name)
VALUES ('018f0000-0000-7000-8000-000000000901', 'Demo Learner')
ON CONFLICT (user_id) DO NOTHING;

-- Default learner preferences for the demo account (mirrors column defaults).
INSERT INTO user_preferences (user_id)
VALUES ('018f0000-0000-7000-8000-000000000901')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO languages (id, code, name_en, name_native, script, text_direction, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000001', 'ja', 'Japanese', '日本語', 'jpan', 'ltr', 0),
    ('018f0000-0000-7000-8000-000000000002', 'ko', 'Korean', '한국어', 'kore', 'ltr', 1),
    ('018f0000-0000-7000-8000-000000000003', 'ar', 'Arabic', 'العربية', 'arab', 'rtl', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO learning_paths (id, language_id, slug, title, description, status, published_at)
VALUES
    ('018f0000-0000-7000-8000-000000000101', '018f0000-0000-7000-8000-000000000001',
     'japanese-beginner', 'Jalur Pemula Jepang',
     'Dari salam pertama sampai angka dasar.', 'published', now()),
    ('018f0000-0000-7000-8000-000000000102', '018f0000-0000-7000-8000-000000000002',
     'korean-beginner', 'Jalur Pemula Korea',
     'Salam, sopan santun, dan kalimat pembuka.', 'published', now()),
    ('018f0000-0000-7000-8000-000000000103', '018f0000-0000-7000-8000-000000000003',
     'arabic-beginner', 'Jalur Pemula Arab',
     'Salam, perkenalan, angka, dan ungkapan sopan.', 'published', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO courses (id, learning_path_id, language_id, slug, title, subtitle, description,
                     estimated_minutes, status, published_at)
VALUES
    ('018f0000-0000-7000-8000-000000000201', '018f0000-0000-7000-8000-000000000101',
     '018f0000-0000-7000-8000-000000000001', 'japanese-a1',
     'Bahasa Jepang A1', 'Salam, diri sendiri, dan angka',
     'Kursus pengantar dengan latihan pilihan ganda dan jawaban ketik.', 90,
     'published', now()),
    ('018f0000-0000-7000-8000-000000000202', '018f0000-0000-7000-8000-000000000102',
     '018f0000-0000-7000-8000-000000000002', 'korean-a1',
     'Bahasa Korea A1', 'Salam, perkenalan, angka, dan sopan santun',
     'Mulai dari 안녕하세요 sampai angka dan ungkapan sopan sehari-hari.', 90,
     'published', now()),
    ('018f0000-0000-7000-8000-000000000203', '018f0000-0000-7000-8000-000000000103',
     '018f0000-0000-7000-8000-000000000003', 'arabic-a1',
     'Bahasa Arab A1', 'Salam, perkenalan, angka, dan ungkapan sopan',
     'Pengantar bahasa Arab standar dengan huruf Arab, transliterasi, dan latihan mendengarkan.', 90,
     'published', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO units (id, course_id, slug, title, description, sort_order, estimated_minutes)
VALUES
    ('018f0000-0000-7000-8000-000000000301', '018f0000-0000-7000-8000-000000000201',
     'perkenalan', 'Perkenalan', 'Salam pembuka dan memperkenalkan diri.', 0, 45),
    ('018f0000-0000-7000-8000-000000000302', '018f0000-0000-7000-8000-000000000201',
     'angka', 'Angka', 'Angka satu sampai lima.', 1, 45),
    ('018f0000-0000-7000-8000-000000000303', '018f0000-0000-7000-8000-000000000202',
     'dasar', 'Dasar', 'Ucapan yang paling sering dipakai.', 0, 45),
    ('018f0000-0000-7000-8000-000000000304', '018f0000-0000-7000-8000-000000000202',
     'angka-sopan', 'Angka & Sopan Santun', 'Berhitung dan ungkapan sopan sehari-hari.', 1, 45),
    ('018f0000-0000-7000-8000-000000000305', '018f0000-0000-7000-8000-000000000203',
     'salam-perkenalan', 'Salam & Perkenalan', 'Salam pembuka dan memperkenalkan diri dalam bahasa Arab.', 0, 45),
    ('018f0000-0000-7000-8000-000000000306', '018f0000-0000-7000-8000-000000000203',
     'angka-ungkapan', 'Angka & Ungkapan', 'Angka dasar dan ungkapan sopan.', 1, 45)
ON CONFLICT (id) DO NOTHING;

-- Lessons start as drafts because a published row must already point at a
-- version; they are published after the versions below exist.
INSERT INTO lessons (id, unit_id, language_id, slug, title, sort_order, status, estimated_minutes)
VALUES
    ('018f0000-0000-7000-8000-000000000401', '018f0000-0000-7000-8000-000000000301',
     '018f0000-0000-7000-8000-000000000001', 'salam-pertama', 'Salam Pertama', 0, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000402', '018f0000-0000-7000-8000-000000000301',
     '018f0000-0000-7000-8000-000000000001', 'memperkenalkan-diri', 'Memperkenalkan Diri', 1, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000403', '018f0000-0000-7000-8000-000000000302',
     '018f0000-0000-7000-8000-000000000001', 'angka-satu-sampai-lima', 'Angka 1-5', 0, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000404', '018f0000-0000-7000-8000-000000000303',
     '018f0000-0000-7000-8000-000000000002', 'halo-dan-terima-kasih', 'Halo dan Terima Kasih', 0, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000405', '018f0000-0000-7000-8000-000000000303',
     '018f0000-0000-7000-8000-000000000002', 'perkenalan-diri', 'Perkenalan Diri', 1, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000406', '018f0000-0000-7000-8000-000000000304',
     '018f0000-0000-7000-8000-000000000002', 'angka-1-5-korea', 'Angka 1-5', 0, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000407', '018f0000-0000-7000-8000-000000000304',
     '018f0000-0000-7000-8000-000000000002', 'terima-kasih-permisi', 'Terima Kasih & Permisi', 1, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000408', '018f0000-0000-7000-8000-000000000305',
     '018f0000-0000-7000-8000-000000000003', 'salam-arab', 'Salam', 0, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000409', '018f0000-0000-7000-8000-000000000305',
     '018f0000-0000-7000-8000-000000000003', 'perkenalan-diri-arab', 'Memperkenalkan Diri', 1, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000410', '018f0000-0000-7000-8000-000000000306',
     '018f0000-0000-7000-8000-000000000003', 'angka-1-5-arab', 'Angka 1-5', 0, 'draft', 10),
    ('018f0000-0000-7000-8000-000000000411', '018f0000-0000-7000-8000-000000000306',
     '018f0000-0000-7000-8000-000000000003', 'ungkapan-sopan-arab', 'Ungkapan Sopan', 1, 'draft', 10)
ON CONFLICT (id) DO NOTHING;

INSERT INTO lesson_versions (id, lesson_id, version_number, title, summary, objectives,
                             content_checksum, estimated_minutes)
VALUES
    ('018f0000-0000-7000-8000-000000000501', '018f0000-0000-7000-8000-000000000401', 1,
     'Salam Pertama', 'Empat salam yang paling sering muncul.', '["Mengenali こんにちは"]',
     decode('a101', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000502', '018f0000-0000-7000-8000-000000000402', 1,
     'Memperkenalkan Diri', 'Kata ganti dan kata benda dasar.', '["Menyebut nama sendiri"]',
     decode('a102', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000503', '018f0000-0000-7000-8000-000000000403', 1,
     'Angka 1-5', 'Membaca dan menulis angka dasar.', '["Membaca angka 1-5"]',
     decode('a103', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000504', '018f0000-0000-7000-8000-000000000404', 1,
     'Halo dan Terima Kasih', 'Dua ucapan yang membuka percakapan.', '["Mengenali 안녕하세요"]',
     decode('a104', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000505', '018f0000-0000-7000-8000-000000000405', 1,
     'Perkenalan Diri', 'Kata ganti dan kata benda dasar bahasa Korea.', '["Menyebut nama sendiri"]',
     decode('a105', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000506', '018f0000-0000-7000-8000-000000000406', 1,
     'Angka 1-5', 'Membaca dan menulis angka dasar bahasa Korea.', '["Membaca angka 1-5"]',
     decode('a106', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000507', '018f0000-0000-7000-8000-000000000407', 1,
     'Terima Kasih & Permisi', 'Ungkapan sopan saat meminta maaf dan berpamitan.', '["Memakai ungkapan sopan"]',
     decode('a107', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000508', '018f0000-0000-7000-8000-000000000408', 1,
     'Salam', 'Lima salam dan sapaan dasar bahasa Arab.', '["Mengenali السلام عليكم"]',
     decode('a108', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000509', '018f0000-0000-7000-8000-000000000409', 1,
     'Memperkenalkan Diri', 'Kata ganti dan kata benda dasar bahasa Arab.', '["Menyebut nama sendiri"]',
     decode('a109', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000510', '018f0000-0000-7000-8000-000000000410', 1,
     'Angka 1-5', 'Mengenal angka Arab 1 sampai 5.', '["Membaca angka 1-5"]',
     decode('a10a', 'hex'), 10),
    ('018f0000-0000-7000-8000-000000000511', '018f0000-0000-7000-8000-000000000411', 1,
     'Ungkapan Sopan', 'Terima kasih, permisi, tolong, dan maaf.', '["Memakai ungkapan sopan"]',
     decode('a10b', 'hex'), 10)
ON CONFLICT (id) DO NOTHING;

UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000501'
WHERE id = '018f0000-0000-7000-8000-000000000401' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000502'
WHERE id = '018f0000-0000-7000-8000-000000000402' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000503'
WHERE id = '018f0000-0000-7000-8000-000000000403' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000504'
WHERE id = '018f0000-0000-7000-8000-000000000404' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000505'
WHERE id = '018f0000-0000-7000-8000-000000000405' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000506'
WHERE id = '018f0000-0000-7000-8000-000000000406' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000507'
WHERE id = '018f0000-0000-7000-8000-000000000407' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000508'
WHERE id = '018f0000-0000-7000-8000-000000000408' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000509'
WHERE id = '018f0000-0000-7000-8000-000000000409' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000510'
WHERE id = '018f0000-0000-7000-8000-000000000410' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000511'
WHERE id = '018f0000-0000-7000-8000-000000000411' AND current_version_id IS NULL;

INSERT INTO lesson_blocks (id, lesson_version_id, block_type, sort_order, payload,
                           payload_schema_version)
VALUES
    ('018f0000-0000-7000-8000-000000000601', '018f0000-0000-7000-8000-000000000501',
     'text', 0, '{"text":"こんにちは (konnichiwa) dipakai siang hari. おはようございます (ohayou gozaimasu) untuk pagi."}', 1),
    ('018f0000-0000-7000-8000-000000000602', '018f0000-0000-7000-8000-000000000502',
     'text', 0, '{"text":"私 (watashi) = saya. 名前 (namae) = nama. 学生 (gakusei) = pelajar."}', 1),
    ('018f0000-0000-7000-8000-000000000603', '018f0000-0000-7000-8000-000000000503',
     'text', 0, '{"text":"いち (ichi) 1, に (ni) 2, さん (san) 3, よん (yon) 4, ご (go) 5."}', 1),
    ('018f0000-0000-7000-8000-000000000604', '018f0000-0000-7000-8000-000000000504',
     'text', 0, '{"text":"안녕하세요 (annyeonghaseyo) = halo. 감사합니다 (gamsahamnida) = terima kasih."}', 1)
ON CONFLICT (id) DO NOTHING;

-- Lesson 1: Salam Pertama
INSERT INTO exercises (id, lesson_version_id, exercise_type, prompt, config,
                       config_schema_version, points, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000701', '018f0000-0000-7000-8000-000000000501',
     'multiple_choice', 'Apa arti こんにちは?', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000702', '018f0000-0000-7000-8000-000000000501',
     'type_answer', 'Tulis "terima kasih" dalam romanisasi Jepang.',
     '{"accepted_texts":["arigatou","arigatō","arigatou gozaimasu"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000703', '018f0000-0000-7000-8000-000000000501',
     'multiple_choice', 'Ucapan mana yang dipakai pada pagi hari?', '{}', 1, 10, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO exercise_options (id, exercise_id, label, option_value, is_correct, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000801', '018f0000-0000-7000-8000-000000000701', 'Halo', 'halo', true, 0),
    ('018f0000-0000-7000-8000-000000000802', '018f0000-0000-7000-8000-000000000701', 'Selamat malam', 'selamat-malam', false, 1),
    ('018f0000-0000-7000-8000-000000000803', '018f0000-0000-7000-8000-000000000701', 'Terima kasih', 'terima-kasih', false, 2),
    ('018f0000-0000-7000-8000-000000000804', '018f0000-0000-7000-8000-000000000703', 'おはようございます', 'ohayou', true, 0),
    ('018f0000-0000-7000-8000-000000000805', '018f0000-0000-7000-8000-000000000703', 'こんばんは', 'konbanwa', false, 1),
    ('018f0000-0000-7000-8000-000000000806', '018f0000-0000-7000-8000-000000000703', 'おやすみなさい', 'oyasumi', false, 2)
ON CONFLICT (id) DO NOTHING;

-- Lesson 2: Memperkenalkan Diri
INSERT INTO exercises (id, lesson_version_id, exercise_type, prompt, config,
                       config_schema_version, points, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000704', '018f0000-0000-7000-8000-000000000502',
     'multiple_choice', 'Apa arti 私?', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000705', '018f0000-0000-7000-8000-000000000502',
     'type_answer', 'Tulis "nama" dalam romanisasi Jepang.',
     '{"accepted_texts":["namae"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000706', '018f0000-0000-7000-8000-000000000502',
     'multiple_choice', 'Apa arti 学生?', '{}', 1, 10, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO exercise_options (id, exercise_id, label, option_value, is_correct, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000807', '018f0000-0000-7000-8000-000000000704', 'Saya', 'saya', true, 0),
    ('018f0000-0000-7000-8000-000000000808', '018f0000-0000-7000-8000-000000000704', 'Kamu', 'kamu', false, 1),
    ('018f0000-0000-7000-8000-000000000809', '018f0000-0000-7000-8000-000000000704', 'Dia', 'dia', false, 2),
    ('018f0000-0000-7000-8000-000000000810', '018f0000-0000-7000-8000-000000000706', 'Pelajar', 'pelajar', true, 0),
    ('018f0000-0000-7000-8000-000000000811', '018f0000-0000-7000-8000-000000000706', 'Guru', 'guru', false, 1),
    ('018f0000-0000-7000-8000-000000000812', '018f0000-0000-7000-8000-000000000706', 'Dokter', 'dokter', false, 2)
ON CONFLICT (id) DO NOTHING;

-- Lesson 3: Angka 1-5
INSERT INTO exercises (id, lesson_version_id, exercise_type, prompt, config,
                       config_schema_version, points, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000707', '018f0000-0000-7000-8000-000000000503',
     'multiple_choice', 'Angka 3 dalam bahasa Jepang adalah...', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000708', '018f0000-0000-7000-8000-000000000503',
     'multiple_choice', 'いち adalah angka...', '{}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000709', '018f0000-0000-7000-8000-000000000503',
     'type_answer', 'Tulis angka 5 dalam romanisasi Jepang.',
     '{"accepted_texts":["go"]}', 1, 10, 2),
    ('018f0000-0000-7000-8000-000000000710', '018f0000-0000-7000-8000-000000000503',
     'multiple_choice', 'に adalah angka...', '{}', 1, 10, 3)
ON CONFLICT (id) DO NOTHING;

INSERT INTO exercise_options (id, exercise_id, label, option_value, is_correct, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000813', '018f0000-0000-7000-8000-000000000707', 'さん', 'san', true, 0),
    ('018f0000-0000-7000-8000-000000000814', '018f0000-0000-7000-8000-000000000707', 'に', 'ni', false, 1),
    ('018f0000-0000-7000-8000-000000000815', '018f0000-0000-7000-8000-000000000707', 'ご', 'go', false, 2),
    ('018f0000-0000-7000-8000-000000000816', '018f0000-0000-7000-8000-000000000708', '1', 'ichi', true, 0),
    ('018f0000-0000-7000-8000-000000000817', '018f0000-0000-7000-8000-000000000708', '2', 'ni', false, 1),
    ('018f0000-0000-7000-8000-000000000818', '018f0000-0000-7000-8000-000000000708', '5', 'go', false, 2),
    ('018f0000-0000-7000-8000-000000000819', '018f0000-0000-7000-8000-000000000710', '2', 'ni', true, 0),
    ('018f0000-0000-7000-8000-000000000820', '018f0000-0000-7000-8000-000000000710', '1', 'ichi', false, 1),
    ('018f0000-0000-7000-8000-000000000821', '018f0000-0000-7000-8000-000000000710', '4', 'yon', false, 2)
ON CONFLICT (id) DO NOTHING;

-- Lesson 4 (Korean): Halo dan Terima Kasih
INSERT INTO exercises (id, lesson_version_id, exercise_type, prompt, config,
                       config_schema_version, points, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000711', '018f0000-0000-7000-8000-000000000504',
     'multiple_choice', 'Apa arti 안녕하세요?', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000712', '018f0000-0000-7000-8000-000000000504',
     'type_answer', 'Tulis "terima kasih" dalam romanisasi Korea.',
     '{"accepted_texts":["gamsahamnida","kamsahamnida"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000713', '018f0000-0000-7000-8000-000000000504',
     'multiple_choice', '감사합니다 dipakai untuk...', '{}', 1, 10, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO exercise_options (id, exercise_id, label, option_value, is_correct, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000822', '018f0000-0000-7000-8000-000000000711', 'Halo', 'halo', true, 0),
    ('018f0000-0000-7000-8000-000000000823', '018f0000-0000-7000-8000-000000000711', 'Terima kasih', 'terima-kasih', false, 1),
    ('018f0000-0000-7000-8000-000000000824', '018f0000-0000-7000-8000-000000000711', 'Maaf', 'maaf', false, 2),
    ('018f0000-0000-7000-8000-000000000825', '018f0000-0000-7000-8000-000000000713', 'Berterima kasih', 'terima-kasih', true, 0),
    ('018f0000-0000-7000-8000-000000000826', '018f0000-0000-7000-8000-000000000713', 'Meminta maaf', 'maaf', false, 1),
    ('018f0000-0000-7000-8000-000000000827', '018f0000-0000-7000-8000-000000000713', 'Menyapa pagi', 'pagi', false, 2)
ON CONFLICT (id) DO NOTHING;

-- ── Vocabulary entries (review card source material) ───────────────────────
-- Japanese vocabulary for lessons 2 and 3; Korean for lesson 4.
INSERT INTO vocabulary_entries (id, language_id, term, reading, romanization,
                               part_of_speech, definition, definition_locale,
                               example_sentence, example_translation)
VALUES
    ('018f0000-0000-7000-8000-000000001001', '018f0000-0000-7000-8000-000000000001',
     '私', 'わたし', 'watashi', 'pronomina', 'saya', 'id',
     '私は学生です。', 'Saya adalah pelajar.'),
    ('018f0000-0000-7000-8000-000000001002', '018f0000-0000-7000-8000-000000000001',
     '名前', 'なまえ', 'namae', 'nomina', 'nama', 'id',
     'お名前は何ですか。', 'Siapa nama Anda?'),
    ('018f0000-0000-7000-8000-000000001003', '018f0000-0000-7000-8000-000000000001',
     '学生', 'がくせい', 'gakusei', 'nomina', 'pelajar', 'id',
     '私は学生です。', 'Saya seorang pelajar.'),
    ('018f0000-0000-7000-8000-000000001004', '018f0000-0000-7000-8000-000000000001',
     'いち', '一', 'ichi', 'bilangan', 'satu (1)', 'id',
     'いち、に、さん。', 'Satu, dua, tiga.'),
    ('018f0000-0000-7000-8000-000000001005', '018f0000-0000-7000-8000-000000000001',
     'に', '二', 'ni', 'bilangan', 'dua (2)', 'id',
     'にほんは に です。', 'Jepang adalah dua.'),
    ('018f0000-0000-7000-8000-000000001006', '018f0000-0000-7000-8000-000000000001',
     'さん', '三', 'san', 'bilangan', 'tiga (3)', 'id',
     'さんびきの ねこ。', 'Tiga ekor kucing.'),
    ('018f0000-0000-7000-8000-000000001007', '018f0000-0000-7000-8000-000000000001',
     'よん', '四', 'yon', 'bilangan', 'empat (4)', 'id',
     'よんかい。', 'Empat kali.'),
    ('018f0000-0000-7000-8000-000000001008', '018f0000-0000-7000-8000-000000000001',
     'ご', '五', 'go', 'bilangan', 'lima (5)', 'id',
     'ごふん。', 'Lima menit.'),
    ('018f0000-0000-7000-8000-000000001009', '018f0000-0000-7000-8000-000000000002',
     '안녕하세요', NULL, 'annyeonghaseyo', 'ungkapan', 'halo', 'id',
     '안녕하세요, 만나서 반갑습니다.', 'Halo, senang bertemu dengan Anda.'),
    ('018f0000-0000-7000-8000-000000001010', '018f0000-0000-7000-8000-000000000002',
     '감사합니다', NULL, 'gamsahamnida', 'ungkapan', 'terima kasih', 'id',
     '도와줘서 감사합니다.', 'Terima kasih sudah membantu.')
ON CONFLICT (id) DO NOTHING;

-- Vocabulary list blocks reference entries by id; completing the lesson seeds
-- review cards from those ids. The text is what the lesson player shows.
INSERT INTO lesson_blocks (id, lesson_version_id, block_type, sort_order, payload,
                           payload_schema_version)
VALUES
    ('018f0000-0000-7000-8000-000000000605', '018f0000-0000-7000-8000-000000000502',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: 私 (watashi) = saya, 名前 (namae) = nama, 学生 (gakusei) = pelajar.","entry_ids":["018f0000-0000-7000-8000-000000001001","018f0000-0000-7000-8000-000000001002","018f0000-0000-7000-8000-000000001003"]}',
     1),
    ('018f0000-0000-7000-8000-000000000606', '018f0000-0000-7000-8000-000000000503',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: いち (ichi) 1, に (ni) 2, さん (san) 3, よん (yon) 4, ご (go) 5.","entry_ids":["018f0000-0000-7000-8000-000000001004","018f0000-0000-7000-8000-000000001005","018f0000-0000-7000-8000-000000001006","018f0000-0000-7000-8000-000000001007","018f0000-0000-7000-8000-000000001008"]}',
     1),
    ('018f0000-0000-7000-8000-000000000607', '018f0000-0000-7000-8000-000000000504',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: 안녕하세요 (annyeonghaseyo) = halo, 감사합니다 (gamsahamnida) = terima kasih.","entry_ids":["018f0000-0000-7000-8000-000000001009","018f0000-0000-7000-8000-000000001010"]}',
     1)
ON CONFLICT (id) DO NOTHING;

-- Extended exercise types: match_pairs (lesson 2, lesson 4) and order_tokens
-- (lesson 2, lesson 3). The grading key lives in `config` and never leaves
-- the server before submission.
INSERT INTO exercises (id, lesson_version_id, exercise_type, prompt, config,
                       config_schema_version, points, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000714', '018f0000-0000-7000-8000-000000000502',
     'match_pairs', 'Pasangkan setiap kata Jepang dengan artinya.',
     '{"left":[{"id":"watashi","label":"私"},{"id":"namae","label":"名前"},{"id":"gakusei","label":"学生"}],"right":[{"id":"saya","label":"Saya"},{"id":"nama","label":"Nama"},{"id":"pelajar","label":"Pelajar"}],"pairs":[["watashi","saya"],["namae","nama"],["gakusei","pelajar"]]}',
     1, 10, 3),
    ('018f0000-0000-7000-8000-000000000715', '018f0000-0000-7000-8000-000000000502',
     'order_tokens', 'Susun kalimat "Saya adalah pelajar." dalam bahasa Jepang.',
     '{"tokens":[{"id":"watashi","label":"私"},{"id":"wa","label":"は"},{"id":"gakusei","label":"学生"},{"id":"desu","label":"です"}],"correct_order":["watashi","wa","gakusei","desu"]}',
     1, 10, 4),
    ('018f0000-0000-7000-8000-000000000716', '018f0000-0000-7000-8000-000000000503',
     'order_tokens', 'Urutkan angka dari 1 sampai 5.',
     '{"tokens":[{"id":"ichi","label":"いち"},{"id":"ni","label":"に"},{"id":"san","label":"さん"},{"id":"yon","label":"よん"},{"id":"go","label":"ご"}],"correct_order":["ichi","ni","san","yon","go"]}',
     1, 10, 4),
    ('018f0000-0000-7000-8000-000000000717', '018f0000-0000-7000-8000-000000000504',
     'match_pairs', 'Pasangkan setiap ucapan Korea dengan artinya.',
     '{"left":[{"id":"annyeong","label":"안녕하세요"},{"id":"gamsa","label":"감사합니다"}],"right":[{"id":"halo","label":"Halo"},{"id":"terimakasih","label":"Terima kasih"}],"pairs":[["annyeong","halo"],["gamsa","terimakasih"]]}',
     1, 10, 3)
ON CONFLICT (id) DO NOTHING;

-- ── Expanded Korean vocabulary (lessons 405-407) ───────────────────────────
INSERT INTO vocabulary_entries (id, language_id, term, reading, romanization,
                               part_of_speech, definition, definition_locale,
                               example_sentence, example_translation, illustration_key)
VALUES
    ('018f0000-0000-7000-8000-000000001011', '018f0000-0000-7000-8000-000000000002',
     '저', NULL, 'jeo', 'pronomina', 'saya (bentuk sopan)', 'id',
     '저는 학생이에요.', 'Saya seorang pelajar.', 'self-intro'),
    ('018f0000-0000-7000-8000-000000001012', '018f0000-0000-7000-8000-000000000002',
     '이름', NULL, 'ireum', 'nomina', 'nama', 'id',
     '제 이름은 민수예요.', 'Nama saya Minsu.', 'name-tag'),
    ('018f0000-0000-7000-8000-000000001013', '018f0000-0000-7000-8000-000000000002',
     '학생', NULL, 'haksaeng', 'nomina', 'pelajar', 'id',
     '저는 학생이에요.', 'Saya seorang pelajar.', 'student'),
    ('018f0000-0000-7000-8000-000000001014', '018f0000-0000-7000-8000-000000000002',
     '하나', NULL, 'hana', 'bilangan', 'satu (1)', 'id',
     '하나, 둘, 셋.', 'Satu, dua, tiga.', 'number-1'),
    ('018f0000-0000-7000-8000-000000001015', '018f0000-0000-7000-8000-000000000002',
     '둘', NULL, 'dul', 'bilangan', 'dua (2)', 'id',
     '둘, 셋, 넷.', 'Dua, tiga, empat.', 'number-2'),
    ('018f0000-0000-7000-8000-000000001016', '018f0000-0000-7000-8000-000000000002',
     '셋', NULL, 'set', 'bilangan', 'tiga (3)', 'id',
     '셋, 넷, 다섯.', 'Tiga, empat, lima.', 'number-3'),
    ('018f0000-0000-7000-8000-000000001017', '018f0000-0000-7000-8000-000000000002',
     '넷', NULL, 'net', 'bilangan', 'empat (4)', 'id',
     '넷 다음은 다섯.', 'Setelah empat adalah lima.', 'number-4'),
    ('018f0000-0000-7000-8000-000000001018', '018f0000-0000-7000-8000-000000000002',
     '다섯', NULL, 'daseot', 'bilangan', 'lima (5)', 'id',
     '다섯 손가락.', 'Lima jari.', 'number-5'),
    ('018f0000-0000-7000-8000-000000001019', '018f0000-0000-7000-8000-000000000002',
     '미안합니다', NULL, 'mianhamnida', 'ungkapan', 'maaf', 'id',
     '늦어서 미안합니다.', 'Maaf karena terlambat.', 'apology'),
    ('018f0000-0000-7000-8000-000000001020', '018f0000-0000-7000-8000-000000000002',
     '괜찮아요', NULL, 'gwaenchanayo', 'ungkapan', 'tidak apa-apa', 'id',
     '괜찮아요, 걱정하지 마세요.', 'Tidak apa-apa, jangan khawatir.', 'okay'),
    ('018f0000-0000-7000-8000-000000001021', '018f0000-0000-7000-8000-000000000002',
     '안녕히 가세요', NULL, 'annyeonghi gaseyo', 'ungkapan', 'selamat jalan', 'id',
     '안녕히 가세요, 내일 봐요.', 'Selamat jalan, sampai besok.', 'goodbye-wave'),
    ('018f0000-0000-7000-8000-000000001022', '018f0000-0000-7000-8000-000000000002',
     '안녕히 계세요', NULL, 'annyeonghi gyeseyo', 'ungkapan', 'selamat tinggal', 'id',
     '안녕히 계세요, 감사합니다.', 'Selamat tinggal, terima kasih.', 'stay-well')
ON CONFLICT (id) DO NOTHING;

-- ── Arabic vocabulary (lessons 408-411) ────────────────────────────────────
INSERT INTO vocabulary_entries (id, language_id, term, reading, romanization,
                               part_of_speech, definition, definition_locale,
                               example_sentence, example_translation, illustration_key)
VALUES
    ('018f0000-0000-7000-8000-000000001023', '018f0000-0000-7000-8000-000000000003',
     'السلام عليكم', NULL, 'as-salamu alaykum', 'ungkapan', 'halo / salam', 'id',
     'السلام عليكم، كيف حالك؟', 'Halo, apa kabarmu?', 'salam'),
    ('018f0000-0000-7000-8000-000000001024', '018f0000-0000-7000-8000-000000000003',
     'مرحبا', NULL, 'marhaban', 'ungkapan', 'halo', 'id',
     'مرحبا، اسمي أحمد.', 'Halo, nama saya Ahmad.', 'greeting-wave'),
    ('018f0000-0000-7000-8000-000000001025', '018f0000-0000-7000-8000-000000000003',
     'صباح الخير', NULL, 'sabah al-khair', 'ungkapan', 'selamat pagi', 'id',
     'صباح الخير يا صديقي.', 'Selamat pagi, teman.', 'good-morning'),
    ('018f0000-0000-7000-8000-000000001026', '018f0000-0000-7000-8000-000000000003',
     'مساء الخير', NULL, 'masa al-khair', 'ungkapan', 'selamat sore/malam', 'id',
     'مساء الخير، أهلا بك.', 'Selamat malam, selamat datang.', 'good-evening'),
    ('018f0000-0000-7000-8000-000000001027', '018f0000-0000-7000-8000-000000000003',
     'مع السلامة', NULL, 'ma''a as-salamah', 'ungkapan', 'selamat tinggal', 'id',
     'مع السلامة، أراك غدا.', 'Selamat tinggal, sampai jumpa besok.', 'goodbye-wave'),
    ('018f0000-0000-7000-8000-000000001028', '018f0000-0000-7000-8000-000000000003',
     'أنا', NULL, 'ana', 'pronomina', 'saya', 'id',
     'أنا طالب.', 'Saya seorang pelajar.', 'self-intro'),
    ('018f0000-0000-7000-8000-000000001029', '018f0000-0000-7000-8000-000000000003',
     'اسمي', NULL, 'ismi', 'nomina', 'nama saya', 'id',
     'اسمي سارة.', 'Nama saya Sarah.', 'name-tag'),
    ('018f0000-0000-7000-8000-000000001030', '018f0000-0000-7000-8000-000000000003',
     'طالب', NULL, 'talib', 'nomina', 'pelajar (laki-laki)', 'id',
     'أنا طالب في الجامعة.', 'Saya pelajar di universitas.', 'student'),
    ('018f0000-0000-7000-8000-000000001031', '018f0000-0000-7000-8000-000000000003',
     'واحد', NULL, 'wahid', 'bilangan', 'satu (1)', 'id',
     'لدي كتاب واحد.', 'Saya punya satu buku.', 'number-1'),
    ('018f0000-0000-7000-8000-000000001032', '018f0000-0000-7000-8000-000000000003',
     'اثنان', NULL, 'ithnan', 'bilangan', 'dua (2)', 'id',
     'اثنان بعد واحد.', 'Dua setelah satu.', 'number-2'),
    ('018f0000-0000-7000-8000-000000001033', '018f0000-0000-7000-8000-000000000003',
     'ثلاثة', NULL, 'thalathah', 'bilangan', 'tiga (3)', 'id',
     'ثلاثة أقلام.', 'Tiga pena.', 'number-3'),
    ('018f0000-0000-7000-8000-000000001034', '018f0000-0000-7000-8000-000000000003',
     'أربعة', NULL, 'arba''ah', 'bilangan', 'empat (4)', 'id',
     'أربعة كتب.', 'Empat buku.', 'number-4'),
    ('018f0000-0000-7000-8000-000000001035', '018f0000-0000-7000-8000-000000000003',
     'خمسة', NULL, 'khamsah', 'bilangan', 'lima (5)', 'id',
     'خمسة أيام.', 'Lima hari.', 'number-5'),
    ('018f0000-0000-7000-8000-000000001036', '018f0000-0000-7000-8000-000000000003',
     'شكرا', NULL, 'shukran', 'ungkapan', 'terima kasih', 'id',
     'شكرا جزيلا.', 'Terima kasih banyak.', 'thank-you'),
    ('018f0000-0000-7000-8000-000000001037', '018f0000-0000-7000-8000-000000000003',
     'عفوا', NULL, 'afwan', 'ungkapan', 'permisi / sama-sama', 'id',
     'عفوا، أين المحطة؟', 'Permisi, di mana stasiunnya?', 'excuse-me'),
    ('018f0000-0000-7000-8000-000000001038', '018f0000-0000-7000-8000-000000000003',
     'من فضلك', NULL, 'min fadlik', 'ungkapan', 'tolong', 'id',
     'الماء من فضلك.', 'Tolong airnya.', 'please'),
    ('018f0000-0000-7000-8000-000000001039', '018f0000-0000-7000-8000-000000000003',
     'آسف', NULL, 'asif', 'ungkapan', 'maaf', 'id',
     'آسف، أنا متأخر.', 'Maaf, saya terlambat.', 'apology')
ON CONFLICT (id) DO NOTHING;

-- Backfill illustration keys for the original Japanese and Korean entries.
-- `vocabulary_entries` is mutable (only content versions, blocks, exercises,
-- options and review history are append-only), so this stays idempotent.
UPDATE vocabulary_entries SET illustration_key = 'self-intro'
WHERE id = '018f0000-0000-7000-8000-000000001001' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'name-tag'
WHERE id = '018f0000-0000-7000-8000-000000001002' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'student'
WHERE id = '018f0000-0000-7000-8000-000000001003' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'number-1'
WHERE id = '018f0000-0000-7000-8000-000000001004' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'number-2'
WHERE id = '018f0000-0000-7000-8000-000000001005' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'number-3'
WHERE id = '018f0000-0000-7000-8000-000000001006' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'number-4'
WHERE id = '018f0000-0000-7000-8000-000000001007' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'number-5'
WHERE id = '018f0000-0000-7000-8000-000000001008' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'greeting-wave'
WHERE id = '018f0000-0000-7000-8000-000000001009' AND illustration_key IS NULL;
UPDATE vocabulary_entries SET illustration_key = 'thank-you'
WHERE id = '018f0000-0000-7000-8000-000000001010' AND illustration_key IS NULL;

-- ── New lesson content blocks (text + vocabulary_list per lesson) ──────────
INSERT INTO lesson_blocks (id, lesson_version_id, block_type, sort_order, payload,
                           payload_schema_version)
VALUES
    ('018f0000-0000-7000-8000-000000000608', '018f0000-0000-7000-8000-000000000505',
     'text', 0,
     '{"text":"저 (jeo) = saya, 이름 (ireum) = nama, 학생 (haksaeng) = pelajar. Pola: 저는 ... 예요/이에요.","illustration_key":"self-intro"}',
     1),
    ('018f0000-0000-7000-8000-000000000609', '018f0000-0000-7000-8000-000000000505',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: 저 (jeo) = saya, 이름 (ireum) = nama, 학생 (haksaeng) = pelajar.","illustration_key":"self-intro","entry_ids":["018f0000-0000-7000-8000-000000001011","018f0000-0000-7000-8000-000000001012","018f0000-0000-7000-8000-000000001013"]}',
     1),
    ('018f0000-0000-7000-8000-000000000610', '018f0000-0000-7000-8000-000000000506',
     'text', 0,
     '{"text":"하나 (hana) 1, 둘 (dul) 2, 셋 (set) 3, 넷 (net) 4, 다섯 (daseot) 5.","illustration_key":"number-3"}',
     1),
    ('018f0000-0000-7000-8000-000000000611', '018f0000-0000-7000-8000-000000000506',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: 하나 (hana) 1, 둘 (dul) 2, 셋 (set) 3, 넷 (net) 4, 다섯 (daseot) 5.","illustration_key":"number-1","entry_ids":["018f0000-0000-7000-8000-000000001014","018f0000-0000-7000-8000-000000001015","018f0000-0000-7000-8000-000000001016","018f0000-0000-7000-8000-000000001017","018f0000-0000-7000-8000-000000001018"]}',
     1),
    ('018f0000-0000-7000-8000-000000000612', '018f0000-0000-7000-8000-000000000507',
     'text', 0,
     '{"text":"미안합니다 (mianhamnida) = maaf, 괜찮아요 (gwaenchanayo) = tidak apa-apa, 안녕히 가세요 (annyeonghi gaseyo) = selamat jalan, 안녕히 계세요 (annyeonghi gyeseyo) = selamat tinggal.","illustration_key":"apology"}',
     1),
    ('018f0000-0000-7000-8000-000000000613', '018f0000-0000-7000-8000-000000000507',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: 미안합니다 (maaf), 괜찮아요 (tidak apa-apa), 안녕히 가세요 (selamat jalan), 안녕히 계세요 (selamat tinggal).","illustration_key":"goodbye-wave","entry_ids":["018f0000-0000-7000-8000-000000001019","018f0000-0000-7000-8000-000000001020","018f0000-0000-7000-8000-000000001021","018f0000-0000-7000-8000-000000001022"]}',
     1),
    ('018f0000-0000-7000-8000-000000000614', '018f0000-0000-7000-8000-000000000508',
     'text', 0,
     '{"text":"السلام عليكم (as-salamu alaykum) = salam, مرحبا (marhaban) = halo, صباح الخير (sabah al-khair) = selamat pagi, مساء الخير (masa al-khair) = selamat sore/malam, مع السلامة (ma''a as-salamah) = selamat tinggal.","illustration_key":"salam"}',
     1),
    ('018f0000-0000-7000-8000-000000000615', '018f0000-0000-7000-8000-000000000508',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: lima salam dan sapaan dasar bahasa Arab.","illustration_key":"salam","entry_ids":["018f0000-0000-7000-8000-000000001023","018f0000-0000-7000-8000-000000001024","018f0000-0000-7000-8000-000000001025","018f0000-0000-7000-8000-000000001026","018f0000-0000-7000-8000-000000001027"]}',
     1),
    ('018f0000-0000-7000-8000-000000000616', '018f0000-0000-7000-8000-000000000509',
     'text', 0,
     '{"text":"أنا (ana) = saya, اسمي (ismi) = nama saya, طالب (talib) = pelajar. Pola: أنا طالب.","illustration_key":"self-intro"}',
     1),
    ('018f0000-0000-7000-8000-000000000617', '018f0000-0000-7000-8000-000000000509',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: أنا (saya), اسمي (nama saya), طالب (pelajar).","illustration_key":"self-intro","entry_ids":["018f0000-0000-7000-8000-000000001028","018f0000-0000-7000-8000-000000001029","018f0000-0000-7000-8000-000000001030"]}',
     1),
    ('018f0000-0000-7000-8000-000000000618', '018f0000-0000-7000-8000-000000000510',
     'text', 0,
     '{"text":"واحد (wahid) 1, اثنان (ithnan) 2, ثلاثة (thalathah) 3, أربعة (arba''ah) 4, خمسة (khamsah) 5.","illustration_key":"number-3"}',
     1),
    ('018f0000-0000-7000-8000-000000000619', '018f0000-0000-7000-8000-000000000510',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: angka 1 sampai 5 dalam bahasa Arab.","illustration_key":"number-1","entry_ids":["018f0000-0000-7000-8000-000000001031","018f0000-0000-7000-8000-000000001032","018f0000-0000-7000-8000-000000001033","018f0000-0000-7000-8000-000000001034","018f0000-0000-7000-8000-000000001035"]}',
     1),
    ('018f0000-0000-7000-8000-000000000620', '018f0000-0000-7000-8000-000000000511',
     'text', 0,
     '{"text":"شكرا (shukran) = terima kasih, عفوا (afwan) = permisi/sama-sama, من فضلك (min fadlik) = tolong, آسف (asif) = maaf.","illustration_key":"thank-you"}',
     1),
    ('018f0000-0000-7000-8000-000000000621', '018f0000-0000-7000-8000-000000000511',
     'vocabulary_list', 1,
     '{"text":"Kosakata baru: ungkapan sopan sehari-hari dalam bahasa Arab.","illustration_key":"thank-you","entry_ids":["018f0000-0000-7000-8000-000000001036","018f0000-0000-7000-8000-000000001037","018f0000-0000-7000-8000-000000001038","018f0000-0000-7000-8000-000000001039"]}',
     1)
ON CONFLICT (id) DO NOTHING;

-- ── Exercises for lessons 405-411 ──────────────────────────────────────────
INSERT INTO exercises (id, lesson_version_id, exercise_type, prompt, config,
                       config_schema_version, points, sort_order)
VALUES
    -- Lesson 405 (Korean): Perkenalan Diri
    ('018f0000-0000-7000-8000-000000000718', '018f0000-0000-7000-8000-000000000505',
     'multiple_choice', 'Apa arti 저?', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000719', '018f0000-0000-7000-8000-000000000505',
     'type_answer', 'Tulis "nama" dalam romanisasi Korea.',
     '{"accepted_texts":["ireum","irum"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000720', '018f0000-0000-7000-8000-000000000505',
     'multiple_choice', 'Apa arti 학생?', '{}', 1, 10, 2),
    -- Lesson 406 (Korean): Angka 1-5
    ('018f0000-0000-7000-8000-000000000721', '018f0000-0000-7000-8000-000000000506',
     'multiple_choice', 'Angka 3 dalam bahasa Korea adalah...', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000722', '018f0000-0000-7000-8000-000000000506',
     'multiple_choice', '하나 adalah angka...', '{}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000723', '018f0000-0000-7000-8000-000000000506',
     'order_tokens', 'Urutkan angka dari 1 sampai 5 dalam bahasa Korea.',
     '{"tokens":[{"id":"hana","label":"하나"},{"id":"dul","label":"둘"},{"id":"set","label":"셋"},{"id":"net","label":"넷"},{"id":"daseot","label":"다섯"}],"correct_order":["hana","dul","set","net","daseot"]}',
     1, 10, 2),
    -- Lesson 407 (Korean): Terima Kasih & Permisi
    ('018f0000-0000-7000-8000-000000000724', '018f0000-0000-7000-8000-000000000507',
     'multiple_choice', 'Apa arti 미안합니다?', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000725', '018f0000-0000-7000-8000-000000000507',
     'type_answer', 'Tulis "maaf" dalam romanisasi Korea.',
     '{"accepted_texts":["mianhamnida","mianhaeyo","joesonghamnida"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000726', '018f0000-0000-7000-8000-000000000507',
     'multiple_choice', 'Ucapan mana yang berarti "tidak apa-apa"?', '{}', 1, 10, 2),
    -- Lesson 408 (Arabic): Salam
    ('018f0000-0000-7000-8000-000000000727', '018f0000-0000-7000-8000-000000000508',
     'multiple_choice', 'Apa arti السلام عليكم?', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000728', '018f0000-0000-7000-8000-000000000508',
     'type_answer', 'Tulis "selamat pagi" dalam romanisasi Arab.',
     '{"accepted_texts":["sabah alkhayr","sabah al-khair","sabahul khair","sabah al khair"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000729', '018f0000-0000-7000-8000-000000000508',
     'multiple_choice', 'Ungkapan mana yang berarti "selamat tinggal"?', '{}', 1, 10, 2),
    -- Lesson 409 (Arabic): Memperkenalkan Diri
    ('018f0000-0000-7000-8000-000000000730', '018f0000-0000-7000-8000-000000000509',
     'multiple_choice', 'Apa arti أنا?', '{}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000731', '018f0000-0000-7000-8000-000000000509',
     'type_answer', 'Tulis "nama saya" dalam romanisasi Arab.',
     '{"accepted_texts":["ismi","ismii"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000732', '018f0000-0000-7000-8000-000000000509',
     'multiple_choice', 'Apa arti طالب?', '{}', 1, 10, 2),
    -- Lesson 410 (Arabic): Angka 1-5
    ('018f0000-0000-7000-8000-000000000733', '018f0000-0000-7000-8000-000000000510',
     'match_pairs', 'Pasangkan setiap angka Arab dengan angkanya.',
     '{"left":[{"id":"wahid","label":"واحد"},{"id":"ithnan","label":"اثنان"},{"id":"thalathah","label":"ثلاثة"},{"id":"arbaah","label":"أربعة"},{"id":"khamsah","label":"خمسة"}],"right":[{"id":"one","label":"1"},{"id":"two","label":"2"},{"id":"three","label":"3"},{"id":"four","label":"4"},{"id":"five","label":"5"}],"pairs":[["wahid","one"],["ithnan","two"],["thalathah","three"],["arbaah","four"],["khamsah","five"]]}',
     1, 10, 0),
    ('018f0000-0000-7000-8000-000000000734', '018f0000-0000-7000-8000-000000000510',
     'type_answer', 'Tulis angka 5 dalam romanisasi Arab.',
     '{"accepted_texts":["khamsah","khamsa"]}', 1, 10, 1),
    ('018f0000-0000-7000-8000-000000000735', '018f0000-0000-7000-8000-000000000510',
     'order_tokens', 'Urutkan angka dari 1 sampai 5 dalam bahasa Arab.',
     '{"tokens":[{"id":"wahid","label":"واحد"},{"id":"ithnan","label":"اثنان"},{"id":"thalathah","label":"ثلاثة"},{"id":"arbaah","label":"أربعة"},{"id":"khamsah","label":"خمسة"}],"correct_order":["wahid","ithnan","thalathah","arbaah","khamsah"]}',
     1, 10, 2),
    -- Lesson 411 (Arabic): Ungkapan Sopan
    ('018f0000-0000-7000-8000-000000000736', '018f0000-0000-7000-8000-000000000511',
     'type_answer', 'Tulis "terima kasih" dalam romanisasi Arab.',
     '{"accepted_texts":["shukran","syukran"]}', 1, 10, 0),
    ('018f0000-0000-7000-8000-000000000737', '018f0000-0000-7000-8000-000000000511',
     'match_pairs', 'Pasangkan setiap ungkapan sopan Arab dengan artinya.',
     '{"left":[{"id":"shukran","label":"شكرا"},{"id":"afwan","label":"عفوا"},{"id":"minfadlik","label":"من فضلك"},{"id":"asif","label":"آسف"}],"right":[{"id":"thanks","label":"Terima kasih"},{"id":"excuse","label":"Permisi"},{"id":"please","label":"Tolong"},{"id":"sorry","label":"Maaf"}],"pairs":[["shukran","thanks"],["afwan","excuse"],["minfadlik","please"],["asif","sorry"]]}',
     1, 10, 1),
    ('018f0000-0000-7000-8000-000000000738', '018f0000-0000-7000-8000-000000000511',
     'order_tokens', 'Susun ungkapan "tolong" dalam bahasa Arab.',
     '{"tokens":[{"id":"min","label":"من"},{"id":"fadlik","label":"فضلك"}],"correct_order":["min","fadlik"]}',
     1, 10, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO exercise_options (id, exercise_id, label, option_value, is_correct, sort_order)
VALUES
    -- 718 (Apa arti 저?)
    ('018f0000-0000-7000-8000-000000000828', '018f0000-0000-7000-8000-000000000718', 'Saya', 'saya', true, 0),
    ('018f0000-0000-7000-8000-000000000829', '018f0000-0000-7000-8000-000000000718', 'Kamu', 'kamu', false, 1),
    ('018f0000-0000-7000-8000-000000000830', '018f0000-0000-7000-8000-000000000718', 'Dia', 'dia', false, 2),
    -- 720 (Apa arti 학생?)
    ('018f0000-0000-7000-8000-000000000831', '018f0000-0000-7000-8000-000000000720', 'Pelajar', 'pelajar', true, 0),
    ('018f0000-0000-7000-8000-000000000832', '018f0000-0000-7000-8000-000000000720', 'Guru', 'guru', false, 1),
    ('018f0000-0000-7000-8000-000000000833', '018f0000-0000-7000-8000-000000000720', 'Dokter', 'dokter', false, 2),
    -- 721 (Angka 3 Korea)
    ('018f0000-0000-7000-8000-000000000834', '018f0000-0000-7000-8000-000000000721', '셋', 'set', true, 0),
    ('018f0000-0000-7000-8000-000000000835', '018f0000-0000-7000-8000-000000000721', '둘', 'dul', false, 1),
    ('018f0000-0000-7000-8000-000000000836', '018f0000-0000-7000-8000-000000000721', '다섯', 'daseot', false, 2),
    -- 722 (하나는 angka...)
    ('018f0000-0000-7000-8000-000000000837', '018f0000-0000-7000-8000-000000000722', '1', 'hana', true, 0),
    ('018f0000-0000-7000-8000-000000000838', '018f0000-0000-7000-8000-000000000722', '2', 'dul', false, 1),
    ('018f0000-0000-7000-8000-000000000839', '018f0000-0000-7000-8000-000000000722', '5', 'daseot', false, 2),
    -- 724 (Apa arti 미안합니다?)
    ('018f0000-0000-7000-8000-000000000840', '018f0000-0000-7000-8000-000000000724', 'Maaf', 'maaf', true, 0),
    ('018f0000-0000-7000-8000-000000000841', '018f0000-0000-7000-8000-000000000724', 'Terima kasih', 'terima-kasih', false, 1),
    ('018f0000-0000-7000-8000-000000000842', '018f0000-0000-7000-8000-000000000724', 'Selamat pagi', 'pagi', false, 2),
    -- 726 (tidak apa-apa)
    ('018f0000-0000-7000-8000-000000000843', '018f0000-0000-7000-8000-000000000726', '괜찮아요', 'gwaenchanayo', true, 0),
    ('018f0000-0000-7000-8000-000000000844', '018f0000-0000-7000-8000-000000000726', '안녕히 가세요', 'annyeonghi-gaseyo', false, 1),
    ('018f0000-0000-7000-8000-000000000845', '018f0000-0000-7000-8000-000000000726', '감사합니다', 'gamsahamnida', false, 2),
    -- 727 (Apa arti السلام عليكم?)
    ('018f0000-0000-7000-8000-000000000846', '018f0000-0000-7000-8000-000000000727', 'Halo / salam', 'halo', true, 0),
    ('018f0000-0000-7000-8000-000000000847', '018f0000-0000-7000-8000-000000000727', 'Selamat pagi', 'pagi', false, 1),
    ('018f0000-0000-7000-8000-000000000848', '018f0000-0000-7000-8000-000000000727', 'Terima kasih', 'terima-kasih', false, 2),
    -- 729 (selamat tinggal)
    ('018f0000-0000-7000-8000-000000000849', '018f0000-0000-7000-8000-000000000729', 'مع السلامة', 'maasalamah', true, 0),
    ('018f0000-0000-7000-8000-000000000850', '018f0000-0000-7000-8000-000000000729', 'صباح الخير', 'sabah', false, 1),
    ('018f0000-0000-7000-8000-000000000851', '018f0000-0000-7000-8000-000000000729', 'مرحبا', 'marhaban', false, 2),
    -- 730 (Apa arti أنا?)
    ('018f0000-0000-7000-8000-000000000852', '018f0000-0000-7000-8000-000000000730', 'Saya', 'saya', true, 0),
    ('018f0000-0000-7000-8000-000000000853', '018f0000-0000-7000-8000-000000000730', 'Kamu', 'kamu', false, 1),
    ('018f0000-0000-7000-8000-000000000854', '018f0000-0000-7000-8000-000000000730', 'Dia', 'dia', false, 2),
    -- 732 (Apa arti طالب?)
    ('018f0000-0000-7000-8000-000000000855', '018f0000-0000-7000-8000-000000000732', 'Pelajar', 'pelajar', true, 0),
    ('018f0000-0000-7000-8000-000000000856', '018f0000-0000-7000-8000-000000000732', 'Guru', 'guru', false, 1),
    ('018f0000-0000-7000-8000-000000000857', '018f0000-0000-7000-8000-000000000732', 'Dokter', 'dokter', false, 2)
ON CONFLICT (id) DO NOTHING;
