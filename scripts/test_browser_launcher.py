"""Verify browser launcher preconditions without starting a server or using SQL."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


class BrowserLauncherTests(unittest.TestCase):
    def test_invalid_origins_and_failed_operator_generation_stop_before_build(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            script = root / 'scripts/run-browser-tests.sh'
            script.parent.mkdir()
            shutil.copyfile(Path(__file__).with_name(script.name), script)
            (root / 'Glosify.Api.dll').touch()
            # Stub the installed tools. Reaching npm would mean the build started.
            for path, code in [('node', 47), ('npm', 48), ('Glosify.Web/node_modules/.bin/next', 49),
                               ('Glosify.Web/engines/node_modules/.bin/esbuild', 49)]:
                tool = root / path
                tool.parent.mkdir(parents=True, exist_ok=True)
                tool.write_text(f'#!/bin/sh\nexit {code}\n')
                tool.chmod(0o700)

            env = {
                'PATH': str(root) + os.pathsep + os.environ['PATH'],
                'REQUIRE_BROWSER_TESTS': 'true',
                'GLOSIFY_BROWSER_API_URL': 'http://localhost:5098',
                'GLOSIFY_BROWSER_RUN_TOKEN': 'fixture',
                'ConnectionStrings__DefaultConnection': 'fixture',
            }
            for web, expected in [('http://example.invalid:5099', 2), ('http://127.0.0.1:5098', 2),
                                  ('http://localhost:5099', 47), ('http://[::1]:5099', 47)]:
                with self.subTest(web=web):
                    result = subprocess.run(
                        ['bash', script, root], cwd=root, capture_output=True, timeout=10,
                        env={**env, 'GLOSIFY_BROWSER_BASE_URL': web},
                    )
                    self.assertEqual(expected, result.returncode, result.stderr)


if __name__ == '__main__':
    unittest.main()
