// Protections that can be removed on purpose. For each one: what is removed, how, and which checks must then fail.
const node = (wf, name) => wf.nodes.find((n) => n.name === name);

exports.protections = {
  'duplicate-guard': {
    what: 'A form sent again is no longer recognised. Every form is saved as a new row.',
    mustFail: ['one-row-per-job', 'one-draft-per-job'],
    remove(wf) {
      const rules = node(wf, 'New, repeat or changed?').parameters.rules.values;
      rules[0].conditions.conditions[0].leftValue = '={{ true }}';
      rules.slice(1).forEach((r) => { r.conditions.conditions[0].leftValue = '={{ false }}'; });
      node(wf, 'Save the job row').parameters.operation = 'append';
    },
  },
  'missing-info-stop': {
    what: 'A form with missing details is treated as complete.',
    mustFail: ['incomplete-on-hold', 'incomplete-no-draft'],
    remove(wf) {
      const step = node(wf, 'Check the form and add up the bill').parameters;
      step.jsCode = step.jsCode.replace('const complete = missing.length === 0;', 'const complete = true;');
    },
  },
  'draft-memory': {
    what: 'The timer no longer looks at whether a row already has an invoice draft.',
    mustFail: ['one-draft-per-job'],
    remove(wf) {
      const list = node(wf, 'Complete and no draft yet').parameters.conditions;
      list.conditions = list.conditions.filter((c) => !/Draft ID|Invoice draft/.test(c.leftValue));
    },
  },
};
