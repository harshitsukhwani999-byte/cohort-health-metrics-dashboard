import { config } from './src/config.js';
import { createApp } from './src/app.js';
import { createRepo } from './src/repos/index.js';

const repo = await createRepo(config.dataSource);
const app = createApp({ repo, config, logRequests: true });

app.listen(config.port, () => {
  console.log(`Cohort Health API listening on http://localhost:${config.port} (data source: ${repo.kind})`);
});
