// 관리자 권한 주기/빼기. 먼저 화면에서 회원가입한 뒤 실행해요.
//   docker compose exec backend npm run admin -- grant you@example.com
//   docker compose exec backend npm run admin -- revoke you@example.com seeker
//   docker compose exec backend npm run admin -- list
import { all, one, pool, run, waitForDb } from '../db.ts';

const [cmd, email, back] = process.argv.slice(2);

await waitForDb(console.log);

if (cmd === 'list') {
  const rows = await all<{ id: number; email: string; name: string }>(
    "SELECT id, email, name FROM users WHERE role = 'admin' AND deleted_at IS NULL",
  );
  console.table(rows);
} else if ((cmd === 'grant' || cmd === 'revoke') && email) {
  const user = await one<{ id: number; role: string }>('SELECT id, role FROM users WHERE email = ? AND deleted_at IS NULL', [
    email.toLowerCase(),
  ]);
  if (!user) {
    console.error(`${email} 로 가입한 회원이 없어요. 먼저 화면에서 회원가입해 주세요.`);
    process.exitCode = 1;
  } else {
    const role = cmd === 'grant' ? 'admin' : back === 'owner' ? 'owner' : 'seeker';
    await run('UPDATE users SET role = ? WHERE id = ?', [role, user.id]);
    console.log(`${email}: ${user.role} → ${role}`);
  }
} else {
  console.log('사용법: npm run admin -- grant <이메일> | revoke <이메일> [seeker|owner] | list');
  process.exitCode = 1;
}

await pool.end();
