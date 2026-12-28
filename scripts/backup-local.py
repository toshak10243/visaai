"""Back up the local database and private files to a folder outside the repository.

Usage: python scripts/backup-local.py [destination-folder]
Encryption keys in backend/.env are NOT copied. Keep them separately: without
DOCUMENT_ENCRYPTION_KEYS the backed-up documents cannot be decrypted.
"""
import datetime
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / 'backend'


def read_env():
    values = {}
    for line in (BACKEND / '.env').read_text(encoding='utf-8-sig').splitlines():
        if '=' in line and not line.lstrip().startswith('#'):
            key, value = line.split('=', 1)
            values[key.strip()] = value.strip().strip('"\'')
    return values


def postgres_tool(name):
    found = shutil.which(name)
    if found:
        return found
    installed = sorted(Path('C:/Program Files/PostgreSQL').glob(f'*/bin/{name}.exe'),
                       key=lambda p: int(p.parts[-3]))
    if not installed:
        sys.exit(f'{name} not found; add the PostgreSQL bin folder to PATH')
    return str(installed[-1])


def main():
    env = read_env()
    if env.get('DB_HOST', 'localhost') not in ('localhost', '127.0.0.1', '::1'):
        sys.exit('This script only backs up a local database')
    base = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'digiabroad-backups'
    target = (base / datetime.datetime.now().strftime('%Y%m%d-%H%M%S')).resolve()
    if target.is_relative_to(ROOT):
        sys.exit('Choose a destination outside the repository')
    target.mkdir(parents=True)

    dump = target / 'database.dump'
    subprocess.run(
        [postgres_tool('pg_dump'), '-h', env.get('DB_HOST', 'localhost'), '-p', env.get('DB_PORT', '5432'),
         '-U', env.get('DB_USERNAME', 'postgres'), '-Fc', '-f', str(dump), env.get('DB_NAME', 'visaai_db')],
        env={**os.environ, 'PGPASSWORD': env.get('DB_PASSWORD', '')}, check=True)
    subprocess.run([postgres_tool('pg_restore'), '-l', str(dump)], stdout=subprocess.DEVNULL, check=True)

    # Document root may be configured; relative paths are resolved from backend/.
    documents = BACKEND / env.get('PRIVATE_DOCUMENT_ROOT', 'private-storage/documents')
    copied = 0
    for name, source in (('documents', documents), ('uploads', BACKEND / 'uploads')):
        if source.is_dir():
            shutil.copytree(source, target / name)
            copied += sum(1 for p in (target / name).rglob('*') if p.is_file())
    print(f'Backup complete: {target}')
    print(f'Database dump {dump.stat().st_size // 1024} KB, {copied} private files')
    print('Keys are not included: store DOCUMENT_ENCRYPTION_KEYS separately and safely.')


if __name__ == '__main__':
    main()
