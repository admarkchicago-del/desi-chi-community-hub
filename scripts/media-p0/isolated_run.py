"""Run local P0 checks with backend/session credentials removed, never restored."""
import os
import subprocess
import sys
from pathlib import Path

REQUIRED = {
    'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_ANON_KEY', 'LOVABLE_BROWSER_SUPABASE_SESSION_JSON',
}


def main():
    env = dict(os.environ)
    removed = []
    for key in list(env):
        upper = key.upper()
        if key in REQUIRED or any(part in upper for part in (
            'SUPABASE', 'SESSION', 'DATABASE', 'POSTGRES', 'BACKEND',
            'AUTH_TOKEN', 'TEST_USER', 'TEST_PASS', 'CREDENTIAL', 'SECRET',
        )) or upper.startswith('PG') or upper.endswith(('_TOKEN', '_API_KEY')):
            removed.append(key)
            env.pop(key, None)
    for key in REQUIRED:
        env.pop(key, None)
    print('Removed backend/session variable names: ' + ', '.join(sorted(removed)), flush=True)
    command = sys.argv[1:]
    if not command:
        raise SystemExit('Provide a local check command.')
    if any('jobsCategoryPosting.test.ts' in arg and not arg.startswith('--exclude=') for arg in command):
        raise SystemExit('Connected Jobs test is prohibited in this runner.')
    if 'vitest' in ' '.join(command):
        # Vite can load .env files after process variables are removed. Exclude
        # every direct connected-client test, not only the session-gated test.
        connected = [p for p in Path('src/test').rglob('*test.ts*')
                     if 'createClient' in p.read_text()]
        command.extend(f'--exclude={p}' for p in connected)
    raise SystemExit(subprocess.run(command, env=env, check=False).returncode)


if __name__ == '__main__':
    main()