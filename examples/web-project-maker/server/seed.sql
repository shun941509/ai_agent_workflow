INSERT INTO projects (id, name, updated_at) VALUES
    (1, '비품 대장', strftime('%Y-%m-%dT%H:%M:%f', 'now') || '000Z'),
    (2, '독서 기록', strftime('%Y-%m-%dT%H:%M:%f', 'now') || '000Z');
INSERT INTO project_fields (project_id, position, label, kind, required) VALUES
    (1, 0, '비품명', 'text', 1),
    (1, 1, '수량', 'number', 1),
    (1, 2, '점검일', 'date', 0),
    (2, 0, '책 제목', 'text', 1),
    (2, 1, '지은이', 'text', 0),
    (2, 2, '읽은 날', 'date', 0);
