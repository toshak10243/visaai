"""Export first-party Git-visible Markdown as a sanitized private review ZIP.

No ignored files, environment files, images, private reports, binaries or dependency docs
are discovered by filesystem recursion. Originals are never rewritten.
"""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import zipfile
import argparse
from datetime import date

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / '.local-tools' / 'documentation-exports'
PUBLIC_EMAIL = 'digiinksolutions2505@gmail.com'


def markdown_paths():
    output = subprocess.check_output(
        ['git', 'ls-files', '--cached', '-z', '--', '*.md'],
        cwd=ROOT,
    ).decode('utf-8')
    paths = set(p for p in output.split('\0') if p)
    # Only this owner's explicitly requested new documents may be included before
    # staging. Never sweep unrelated/untracked Markdown from the working tree.
    approved = [
        'AGENTS.md', 'PRODUCT_MEMORY.md', 'CURRENT_CONTEXT.md',
        'DEVELOPMENT_STATUS.md', 'ROADMAP.md', 'PENDING_TASKS.md', 'docs/INDEX.md',
        'docs/memory/ARCHITECTURE_DECISIONS.md', 'docs/memory/OWNER_PREFERENCES.md',
        'docs/memory/SESSION_HISTORY.md', 'docs/memory/KNOWN_ISSUES_AND_LESSONS.md',
    ]
    paths.update(p for p in approved if (ROOT / p).is_file())
    return sorted(paths)


def sanitize(text):
    # Explicit personal account identifiers; public support and synthetic examples
    # may remain. Do not copy private expected document values to this script.
    text = re.sub(r'(?i)C:[/\\]Users[/\\][^/\\\r\n]+', '[LOCAL_USER]', text)
    text = re.sub(r'(?i)\bToshak(?:\s+Sharma)?\b', '[OWNER]', text)
    text = re.sub(r'(?i)\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b',
                  lambda m: m[0] if m[0].lower() == PUBLIC_EMAIL or m[0].lower().endswith(
                      ('.test', '@example.com', '@example.org', '@example.net')) else '[PRIVATE_EMAIL]', text)
    text = re.sub(r'(?i)\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b', '[PRIVATE_ID]', text)
    text = re.sub(r'-----BEGIN [^-\n]*(?:PRIVATE KEY|CERTIFICATE)-----.*?-----END [^-\n]+-----',
                  '[REDACTED_KEY_MATERIAL]', text, flags=re.S)
    text = re.sub(r'(?im)(\b(?:[A-Z_]*(?:PASSWORD|PASS|SECRET|API_KEY|PRIVATE_KEY|ACCESS_TOKEN|REFRESH_TOKEN))\s*[:=]\s*)([^\r\n]+)',
                  r'\1[REDACTED_VALUE]', text)
    text = re.sub(r'(?i)(postgres(?:ql)?://[^:\s/]+:)[^@\s]+@', r'\1[REDACTED]@', text)
    text = re.sub(r'\b(?:AIza[\w-]{20,}|AQ\.[\w-]{25,}|sk-[\w-]{20,}|gh[pousr]_[\w]{20,})',
                  '[REDACTED_TOKEN]', text)
    text = re.sub(r'\beyJ[\w-]+\.[\w-]+\.[\w-]+\b', '[REDACTED_JWT]', text)
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--date', type=date.fromisoformat, default=date.today())
    export_date = parser.parse_args().date
    paths = markdown_paths()
    DEST.mkdir(parents=True, exist_ok=True)
    target = DEST / f'DigiAbroad_Project_Documentation_{export_date.isoformat()}.zip'
    contents = {}
    changed = []
    transcoded = []
    for name in paths:
        path = (ROOT / name).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file() or path.suffix.lower() != '.md':
            raise RuntimeError('Invalid documentation entry')
        try:
            original = path.read_text(encoding='utf-8-sig')
        except UnicodeDecodeError:
            original = path.read_text(encoding='cp1252')
            transcoded.append(name)
        clean = sanitize(original)
        if original != clean:
            changed.append(name)
        contents[name] = clean.encode('utf-8')
    manifest = '# Sanitized documentation export\n\n'
    manifest += (f'Generated {export_date.isoformat()} from first-party Git-visible Markdown. '
                 'Original repository documents are unchanged. Personal identifiers, '
                 'credential assignments and private IDs are redacted conservatively. '
                 'No environment files, uploads, annotations, screenshots, binaries, '
                 'database dumps or backups are included. Non-Markdown links require '
                 'the repository. This derivative does not renew historical evidence.\n\n')
    manifest += '\n'.join(f'- `{name}` — SHA256 `{hashlib.sha256(data).hexdigest()}`'
                          for name, data in contents.items()) + '\n'
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
        for name, data in contents.items():
            archive.writestr(name, data)
        archive.writestr('EXPORT_MANIFEST.md', manifest)
    with zipfile.ZipFile(target) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == set(paths) | {'EXPORT_MANIFEST.md'}
        for name, expected in contents.items():
            actual = archive.read(name)
            assert actual == expected
            assert sanitize(actual.decode('utf-8')) == actual.decode('utf-8')
            assert not re.search(rb'-----BEGIN [^-\n]*PRIVATE KEY|\bAIza[\w-]{20,}|\bAQ\.[\w-]{25,}|\bsk-[\w-]{20,}|\bgh[pousr]_[\w]{20,}', actual)
    audit = dict(markdown_files=len(paths), zip_entries=len(paths) + 1,
                 redacted_documents=len(changed), legacy_cp1252_transcoded=transcoded,
                 originals_unchanged=True,
                 sha256=hashlib.sha256(target.read_bytes()).hexdigest(),
                 zip_integrity='passed', sanitized_payload_verification='passed')
    (DEST / 'export-audit.json').write_text(json.dumps(audit, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(dict(path=str(target), **audit), indent=2))


if __name__ == '__main__':
    main()
