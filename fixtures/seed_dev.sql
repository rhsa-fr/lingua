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

INSERT INTO languages (id, code, name_en, name_native, script, text_direction, sort_order)
VALUES
    ('018f0000-0000-7000-8000-000000000001', 'ja', 'Japanese', '日本語', 'jpan', 'ltr', 0),
    ('018f0000-0000-7000-8000-000000000002', 'ko', 'Korean', '한국어', 'kore', 'ltr', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO learning_paths (id, language_id, slug, title, description, status, published_at)
VALUES
    ('018f0000-0000-7000-8000-000000000101', '018f0000-0000-7000-8000-000000000001',
     'japanese-beginner', 'Jalur Pemula Jepang',
     'Dari salam pertama sampai angka dasar.', 'published', now()),
    ('018f0000-0000-7000-8000-000000000102', '018f0000-0000-7000-8000-000000000002',
     'korean-beginner', 'Jalur Pemula Korea',
     'Salam, sopan santun, dan kalimat pembuka.', 'published', now())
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
     'Bahasa Korea A1', 'Salam dan ucapan dasar',
     'Mulai dari 안녕하세요 sampai berterima kasih dengan sopan.', 45,
     'published', now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO units (id, course_id, slug, title, description, sort_order, estimated_minutes)
VALUES
    ('018f0000-0000-7000-8000-000000000301', '018f0000-0000-7000-8000-000000000201',
     'perkenalan', 'Perkenalan', 'Salam pembuka dan memperkenalkan diri.', 0, 45),
    ('018f0000-0000-7000-8000-000000000302', '018f0000-0000-7000-8000-000000000201',
     'angka', 'Angka', 'Angka satu sampai lima.', 1, 45),
    ('018f0000-0000-7000-8000-000000000303', '018f0000-0000-7000-8000-000000000202',
     'dasar', 'Dasar', 'Ucapan yang paling sering dipakai.', 0, 45)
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
     '018f0000-0000-7000-8000-000000000002', 'halo-dan-terima-kasih', 'Halo dan Terima Kasih', 0, 'draft', 10)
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
     decode('a104', 'hex'), 10)
ON CONFLICT (id) DO NOTHING;

UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000501'
WHERE id = '018f0000-0000-7000-8000-000000000401' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000502'
WHERE id = '018f0000-0000-7000-8000-000000000402' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000503'
WHERE id = '018f0000-0000-7000-8000-000000000403' AND current_version_id IS NULL;
UPDATE lessons SET status = 'published', current_version_id = '018f0000-0000-7000-8000-000000000504'
WHERE id = '018f0000-0000-7000-8000-000000000404' AND current_version_id IS NULL;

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
