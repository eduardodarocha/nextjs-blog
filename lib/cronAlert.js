// Failure alert for the cron jobs. Vercel Hobby keeps runtime logs for ~30
// minutes and a failed run returns 500 silently, so a broken job used to go
// unnoticed for weeks. A GitHub issue notifies the repo owner by email/app
// and keeps the error text after the logs expire.
//
// One open issue per job: repeated failures comment on it instead of opening
// a new issue every run. Closing the issue re-arms the alert.
//
// Needs the GITHUB_TOKEN to have Issues: read & write.

const LABEL = 'cron-failure';

export function describeError(error) {
  const status = error?.status ? ` (status ${error.status})` : '';
  return `${error?.message || String(error)}${status}`.slice(0, 1500);
}

// Never throws: a broken alert must not mask the original failure.
export async function reportCronFailure({ octokit, owner, repo, job, error }) {
  try {
    const title = `🚨 Cron failed: ${job}`;
    const when = new Date().toISOString();
    const body = `**Job:** \`${job}\`\n**When:** ${when}\n\n\`\`\`\n${describeError(error)}\n\`\`\`\n\nRuntime logs on Vercel Hobby expire after ~30 minutes; this issue is the record. Close it once fixed.`;

    const { data: open } = await octokit.issues.listForRepo({
      owner,
      repo,
      state: 'open',
      labels: LABEL,
      per_page: 50,
    });
    const existing = open.find((i) => i.title === title && !i.pull_request);

    if (existing) {
      await octokit.issues.createComment({ owner, repo, issue_number: existing.number, body });
      return existing.html_url;
    }
    const { data: issue } = await octokit.issues.create({ owner, repo, title, body, labels: [LABEL] });
    return issue.html_url;
  } catch (alertError) {
    console.error('[cron] could not report failure to GitHub:', alertError.status || '', alertError.message);
    return null;
  }
}
