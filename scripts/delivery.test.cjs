const assert = require('node:assert/strict');
const test = require('node:test');
const workflow = require('../workflows/recover-video-to-dropbox.example.json');
const byName = Object.fromEntries(workflow.nodes.map((node) => [node.name, node]));
const targets = (name, output = 0) => workflow.connections[name]?.main[output]?.map((edge) => edge.node) ?? [];

// Exercise the expression serialized in the importable artifact, rather than a
// second hand-written completion predicate. This expression uses only $json.
const expression = byName['Has downloadable video'].parameters.conditions.conditions[0].leftValue;
const canDeliver = ($json) => Function('$json', `return (${expression.slice(3, -2)});`)($json);

for (const status of ['queued', 'rendering', 'error', 'canceled', 'unknown']) {
  test(`delivery stops for ${status}, even with a stale URL`, () => {
    assert.equal(canDeliver({status, downloads: [{url: 'https://example.com/old.mp4'}]}), false);
  });
}
for (const downloads of [undefined, [], [{}], [{url: 'http://example.com/result.mp4'}]]) {
  test(`complete without a usable HTTPS download stops: ${JSON.stringify(downloads)}`, () => {
    assert.equal(canDeliver({status: 'complete', downloads}), false);
  });
}
test('a complete signed download proceeds without changing its query', () => {
  const url = 'https://example.com/video.mp4?signature=exact&expires=123';
  assert.equal(canDeliver({status: 'complete', downloads: [{url}]}), true);
  const download = byName['Download video bytes'];
  assert.equal(download.parameters.url, '={{ $json.downloads[0].url }}');
  assert.equal(download.parameters.options.response.response.responseFormat, 'file');
  assert.equal(download.parameters.options.response.response.outputPropertyName, 'data');
  assert.equal(download.credentials, undefined);
  assert.equal(download.parameters.authentication, undefined);
});
test('the recovery graph cannot reach a paid generation operation', () => {
  const magicHourNodes = workflow.nodes.filter((node) => node.type.includes('magichour'));
  assert.equal(magicHourNodes.length, 1);
  assert.equal(magicHourNodes[0].type, '@magichourhq/n8n-nodes-magichour.magicHour');
  assert.deepEqual(magicHourNodes[0].parameters, {
    resource: 'project', operation: 'get', projectType: 'video-projects', projectId: 'REPLACE_WITH_ACCEPTED_PROJECT_ID',
  });
  assert.deepEqual(targets('Has downloadable video', 0), ['Download video bytes']);
  assert.deepEqual(targets('Has downloadable video', 1), ['Stop without delivering']);
  assert.deepEqual(targets('Download video bytes'), ['Save video in Dropbox']);
  assert.deepEqual(targets('Save video in Dropbox'), ['Delivery receipt']);
  assert.deepEqual(targets('Stop without delivering'), []);
});
test('the destination consumes bytes at a stable project path and returns a file receipt', () => {
  const upload = byName['Save video in Dropbox'];
  assert.equal(upload.type, 'n8n-nodes-base.dropbox');
  assert.equal(upload.typeVersion, 1);
  assert.equal(upload.parameters.operation, 'upload');
  assert.equal(upload.parameters.binaryData, true);
  assert.equal(upload.parameters.binaryPropertyName, 'data');
  assert.equal(upload.parameters.path, "={{ '/Magic Hour/' + $('Get video').first().json.id + '.mp4' }}");
  const assignments = byName['Delivery receipt'].parameters.assignments.assignments;
  assert.equal(assignments.find((field) => field.name === 'destinationFileId').value, '={{ $json.id }}');
  assert.equal(assignments.find((field) => field.name === 'projectId').value, "={{ $('Get video').first().json.id }}");
  assert.equal(workflow.active, false);
  assert(workflow.nodes.every((node) => !node.credentials));
});
