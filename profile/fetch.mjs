import { readFile, writeFile, mkdir } from 'node:fs/promises';
const config = JSON.parse(await readFile(new URL('./config.json', import.meta.url), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('GITHUB_TOKEN is not set; existing data was left unchanged.'); process.exit(0); }
const query = `query($login:String!, $cursor:String, $from:DateTime!, $to:DateTime!) {
  user(login:$login) { followers { totalCount } repositories(first:100, after:$cursor, ownerAffiliations:OWNER, privacy:PUBLIC, orderBy:{field:UPDATED_AT,direction:DESC}) {
    pageInfo { hasNextPage endCursor } totalCount nodes { name url description isFork stargazerCount primaryLanguage { name color } repositoryTopics(first:100) { nodes { topic { name } } } languages(first:100, orderBy:{field:SIZE,direction:DESC}) { edges { size node { name color } } } }
  } contributionsCollection(from:$from,to:$to) { totalCommitContributions totalPullRequestContributions totalIssueContributions contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } }
}`;
try {
  const now = new Date(), to = now.toISOString(), start = new Date(now); start.setUTCDate(start.getUTCDate()-364); start.setUTCHours(0,0,0,0);
  let cursor = null, user, repos = [];
  do {
    const response = await fetch('https://api.github.com/graphql', { method:'POST', headers:{Authorization:`bearer ${token}`, 'Content-Type':'application/json', 'User-Agent':'profile-cards'}, body:JSON.stringify({query,variables:{login:config.username,cursor,from:start.toISOString(),to}}) });
    const result = await response.json();
    if (!response.ok || result.errors || !result.data?.user) throw new Error(result.errors?.map(e=>e.message).join('; ') || `GitHub API HTTP ${response.status}`);
    user = result.data.user; repos.push(...user.repositories.nodes); cursor = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (cursor);
  const languages = {};
  for (const repo of repos.filter(r=>!r.isFork)) for (const edge of repo.languages.edges) { const l = languages[edge.node.name] ||= {size:0,color:edge.node.color}; l.size += edge.size; }
  const projects = repos.map(r=>({name:r.name,url:r.url,description:r.description,language:r.primaryLanguage?.name || null,color:r.primaryLanguage?.color || null,topics:r.repositoryTopics.nodes.map(n=>n.topic.name),fork:r.isFork,stars:r.stargazerCount}));
  const data = { contributions:user.contributionsCollection, followers:user.followers.totalCount, repositories:user.repositories.totalCount, stars:repos.reduce((n,r)=>n+r.stargazerCount,0), languages, projects };
  await mkdir(new URL('./data/',import.meta.url),{recursive:true});
  await writeFile(new URL('./data/github.json',import.meta.url),JSON.stringify(data,null,2)+'\n');
  await writeFile(new URL('./repositories.json',import.meta.url),JSON.stringify(projects,null,2)+'\n');
  console.log(`Fetched public data for ${config.username}: ${repos.length} repositories.`);
} catch (error) { console.error(`GitHub fetch failed: ${error.message}. Existing data was left unchanged.`); process.exitCode = 1; }
