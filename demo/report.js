// Writes the report. Every number in it comes from the run that just finished.
const fs = require('node:fs');
const { createHash } = require('node:crypto');

exports.write = ({ broken, checks, final, mails, facts, started }) => {
  const passed = checks.filter((c) => c.ok).length;
  const allPassed = passed === checks.length;
  const minutes = ((Date.now() - started) / 60000).toFixed(1);
  const cell = (v) => String(v).replace(/\|/g, '\\|').replace(/\n/g, '<br>');
  const table = (names, rows) => [`| ${names.join(' | ')} |`, `|${names.map(() => '---').join('|')}|`,
    ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
  const version = /n8n:([\d.]+)/.exec(fs.readFileSync('/repo/demo/docker-compose.yml', 'utf8'))[1];
  const workflow = createHash('sha256').update(fs.readFileSync('/repo/workflow/job-to-invoice.json')).digest('hex');
  const shown = ['Work order', 'Status', 'What is missing', 'Customer', 'Labor hours', 'Labor amount', 'Parts used', 'Parts amount', 'Total before tax', 'Invoice draft'];
  const text = `# ${broken ? `Broken on purpose: ${broken.name}` : 'Demo report'}

**${allPassed ? 'PASSED' : 'FAILED'}**: ${passed} of ${checks.length} checks passed.${broken ? `

This run used a damaged copy of the workflow to prove that the checks notice. **A failure is the right result here.**

- Removed: ${broken.what}
- Checks that must fail: ${broken.mustFail.map((id) => `\`${id}\``).join(', ')}
- Noticed: **${broken.mustFail.every((id) => checks.some((c) => c.id === id && !c.ok)) ? 'yes' : 'NO'}**` : ''}

Written by \`demo/check.js\` on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. The checks took ${minutes} minutes.
n8n ${version} is real. Google Sheets, Gmail and the email inbox are local stand-ins. All data is made up.

## Checks

${table(['Result', 'Check', 'What was found', 'Name'], checks.map((c) => [c.ok ? 'pass' : '**FAIL**', c.title, c.found, `\`${c.id}\``]))}

## Measured

${table(['', ''], Object.entries(facts))}

## The office sheet at the end

${table(shown, final.rows.map((r) => shown.map((n) => r[n])))}

## Invoice drafts at the end

${table(['To', 'Subject', 'Total in the email'], final.drafts.map((d) => [d.to, d.subject, /Total before tax: (\S+)/.exec(d.body)?.[1] ?? '(none)']))}

## Emails sent by the workflow

${mails.length ? table(['To', 'Subject'], mails.map((m) => [m.to.join(', '), m.subject])) : 'None.'}

Workflow file tested: \`workflow/job-to-invoice.json\`, SHA-256 \`${workflow}\`
`;
  fs.mkdirSync('/out', { recursive: true });
  fs.writeFileSync('/out/report.md', text);
  fs.writeFileSync('/out/result.json', JSON.stringify({ passed: allPassed, broken: broken?.name ?? null,
    failed: checks.filter((c) => !c.ok).map((c) => c.id), checks, facts }, null, 2) + '\n');
};
