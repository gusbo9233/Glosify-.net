"""Verify the database selected by the local launcher without running Docker or EF."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
import uuid


class DevLauncherTests(unittest.TestCase):
    def test_migrations_use_the_local_https_profile_and_reject_other_databases(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            script = root / 'scripts/dev-local.sh'
            script.parent.mkdir()
            shutil.copyfile(Path(__file__).with_name(script.name), script)
            # Use the installed JSON reader even on hosts that need the Node 24 fallback.
            node = root / 'tmp/node24/node_modules/.bin/node'
            node.parent.mkdir(parents=True)
            node.symlink_to(shutil.which('node'))
            for name, body in {
                'Glosify.Web/node_modules/.bin/tsc': 'exit 1',
                'Glosify.Web/engines/node_modules/.bin/tsc': 'exit 1',
                'npm': 'exit 1',
                'docker': 'case "$1" in ps) echo glosify-sql;; inspect) echo healthy;; *) exit 1;; esac',
                'dotnet': ('if [ "$1" = ef ]; then\n'
                           '  [ "$ConnectionStrings__DefaultConnection" = "$EXPECTED" ] && exit 47\n'
                           '  exit 1\nfi'),
            }.items():
                tool = root / name
                tool.parent.mkdir(parents=True, exist_ok=True)
                tool.write_text('#!/bin/sh\n' + body + '\n', encoding='utf-8')
                tool.chmod(0o700)

            settings = root / 'Glosify.Api/Properties/launchSettings.json'
            settings.parent.mkdir(parents=True)
            key = 'ConnectionStrings__DefaultConnection'
            password = uuid.uuid4().hex
            local = ('Server=localhost,1433;Database=GlosifyNextLocal;User Id=sa;'
                     f'Password={password};Encrypt=True;TrustServerCertificate=True;')
            env = {'PATH': str(root) + os.pathsep + os.environ['PATH'], 'EXPECTED': local,
                   key: 'Server=ignored.invalid;Database=ignored;'}
            for case, value, expected in [
                ('local', local, 47),
                ('remote', local.replace('localhost', 'remote.invalid'), 2),
                ('other database', local.replace('GlosifyNextLocal', 'other'), 2),
                ('override', local + 'Server=other;', 2),
                ('missing', '', 2),
            ]:
                with self.subTest(case=case):
                    settings.write_text(json.dumps({'profiles': {'https': {'environmentVariables': {key: value}}}}),
                                        encoding='utf-8-sig')
                    result = subprocess.run(['bash', script], cwd=root, env=env, timeout=10,
                                            capture_output=True, check=False)
                    self.assertEqual(expected, result.returncode, result.stderr)
                    self.assertNotIn(password.encode(), result.stdout + result.stderr)
