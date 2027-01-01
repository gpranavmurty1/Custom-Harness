import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { PLACES } from '../../../hosting/installer/settings.ts';
import { checkSettings } from '../../../server/platform/settings.ts';
import { readOpeningHours } from '../../../shared/opening-hours.ts';

/**
 * The files that set up the hosting cannot run here. These tests read them, and fail when one of them
 * would open a port, make a storage public, leave out a lock or give a right that is too wide.
 */
const app = resolve(import.meta.dirname, '../../..');
const hosting = join(app, 'hosting');
const read = (path: string): string => readFileSync(join(hosting, path), 'utf8');

interface Resource {
  Type: string;
  Condition?: string;
  Properties: Record<string, unknown>;
}
interface Template {
  Parameters: Record<string, { NoEcho?: boolean; Default?: unknown; MinValue?: number }>;
  Rules: Record<string, unknown>;
  Conditions?: Record<string, unknown>;
  Resources: Record<string, Resource>;
  Outputs: Record<string, unknown>;
}
interface Statement {
  Sid?: string;
  Effect: string;
  Principal?: unknown;
  Action: string | string[];
  Resource?: unknown;
  Condition?: unknown;
}
const templates = {
  first: JSON.parse(read('account-1.json')) as Template,
  second: JSON.parse(read('account-2.json')) as Template,
};
const both = Object.entries(templates);
const ofType = (template: Template, type: string): [string, Resource][] =>
  Object.entries(template.Resources).filter(([, { Type }]) => Type === type);
const listOf = <T>(value: T | T[]): T[] => (Array.isArray(value) ? value : [value]);

/** Everything inside a value, however deep. */
function* inside(value: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(value)) for (const one of value) yield* inside(one);
  else if (typeof value === 'object' && value !== null) {
    yield value as Record<string, unknown>;
    for (const one of Object.values(value)) yield* inside(one);
  }
}
const statementsOf = (value: unknown): Statement[] =>
  [...inside(value)].flatMap((one) =>
    'Effect' in one && 'Action' in one ? [one as unknown as Statement] : [],
  );
const propertiesOf = (template: Template, name: string): Record<string, unknown> => {
  const resource = template.Resources[name];
  if (resource === undefined) throw new Error(`Not in the template: ${name}`);
  return resource.Properties;
};
const actionsOf = (template: Template, name: string): string[] =>
  statementsOf(propertiesOf(template, name))
    .flatMap(({ Action }) => Action)
    .filter((action) => !action.startsWith('logs:') && action !== 'sts:AssumeRole')
    .sort();

test('NFR8.9: only the web ports 80 and 443 are open, in both kinds of addresses', () => {
  const computers = ofType(templates.first, 'AWS::Lightsail::Instance');
  expect(computers).toHaveLength(1);
  const { Networking } = propertiesOf(templates.first, 'Computer') as {
    Networking: { Ports: Record<string, unknown>[] };
  };
  expect(
    Networking.Ports.map(({ FromPort, ToPort, Protocol }) => [FromPort, ToPort, Protocol]),
  ).toEqual([
    [80, 80, 'tcp'],
    [443, 443, 'tcp'],
  ]);
  for (const port of Networking.Ports) expect(port.Ipv6Cidrs).toEqual(['::/0']);
  // Nothing else that a stranger could reach.
  for (const [, template] of both) {
    const types = Object.values(template.Resources).map(({ Type }) => Type);
    expect(
      types.filter((type) => /Lambda::Url|ApiGateway|SecurityGroup|LoadBal/.test(type)),
    ).toEqual([]);
  }
});

test('NFR9.4: customers’ details and their backups stay in India', () => {
  // The first template runs in Mumbai only. In the second, everything but the minute check belongs there.
  expect(JSON.stringify(templates.first.Rules)).toContain('ap-south-1');
  for (const name of ['Backups', 'SecurityRecords', 'Cleaning', 'DailyCheck']) {
    expect(templates.second.Resources[name]?.Condition, name).toBe('InMumbai');
  }
  expect(templates.second.Conditions?.InMumbai).toEqual({
    'Fn::Equals': [{ Ref: 'AWS::Region' }, 'ap-south-1'],
  });
});

test('NFR9.2: every storage is closed to the public, and backups are locked for 8 days', () => {
  const storages = both.flatMap(([, template]) => ofType(template, 'AWS::S3::Bucket'));
  expect(storages).toHaveLength(3);
  for (const [name, { Properties }] of storages) {
    expect(Properties.PublicAccessBlockConfiguration, name).toEqual({
      BlockPublicAcls: true,
      BlockPublicPolicy: true,
      IgnorePublicAcls: true,
      RestrictPublicBuckets: true,
    });
  }
  for (const [name, days] of [
    ['Backups', 8],
    ['SecurityRecords', { Ref: 'SecurityRecordDays' }],
  ] as const) {
    expect(propertiesOf(templates.second, name), name).toMatchObject({
      ObjectLockEnabled: true,
      VersioningConfiguration: { Status: 'Enabled' },
      ObjectLockConfiguration: { Rule: { DefaultRetention: { Mode: 'COMPLIANCE', Days: days } } },
      LifecycleConfiguration: {
        Rules: [{ Status: 'Enabled', AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 } }],
      },
    });
  }
  // The longer time waits for the privacy adviser. Deleting always follows the lock.
  expect(templates.second.Parameters.SecurityRecordDays).toMatchObject({ Default: 8, MinValue: 8 });
  for (const name of ['Cleaning', 'DailyCheck']) {
    const { Environment } = propertiesOf(templates.second, name) as {
      Environment: { Variables: Record<string, unknown> };
    };
    expect(Environment.Variables).toMatchObject({
      BACKUP_DAYS: '8',
      RECORD_DAYS: { Ref: 'SecurityRecordDays' },
    });
  }
});

test('The computer can add files and send warnings, and nothing else', () => {
  expect(actionsOf(templates.second, 'ComputerAdds')).toEqual(['s3:PutObject']);
  expect(actionsOf(templates.second, 'ComputerWarns')).toEqual(['sns:Publish']);
  expect(ofType(templates.second, 'AWS::IAM::User').map(([name]) => name)).toEqual([
    'ComputerAdds',
    'ComputerWarns',
  ]);
  // Access keys are made by a holder, by hand. A template would show them to everyone who may read it.
  for (const [, template] of both) expect(ofType(template, 'AWS::IAM::AccessKey')).toEqual([]);
});

test('Each small program has only the rights that it needs', () => {
  expect(actionsOf(templates.first, 'DoorRights')).toEqual([
    'lightsail:GetInstanceMetricData',
    'lightsail:GetInstancePortStates',
    'lightsail:GetOperationsForResource',
    'lightsail:PutInstancePublicPorts',
    'sns:Publish',
  ]);
  expect(actionsOf(templates.second, 'CleaningRights')).toEqual([
    's3:DeleteObjectVersion',
    's3:ListBucketVersions',
  ]);
  // It sees names, sizes, dates and locks. Never what is in a file.
  expect(actionsOf(templates.second, 'DailyCheckRights')).toEqual([
    's3:GetObjectRetention',
    's3:ListBucketVersions',
    'ssm:PutParameter',
  ]);
  expect(actionsOf(templates.second, 'MinuteCheckRights')).toEqual([
    'cloudwatch:PutMetricData',
    'sns:Publish',
    'ssm:GetParameters',
    'ssm:PutParameter',
  ]);
});

test('No right is wider than its reason, and people always need a second proof', () => {
  /** Rights that Amazon offers for everything only, or that are limited by a condition. */
  const everything = new Set(['SeeMeasurements', 'Computers', 'SayFinished', 'AddNothing']);
  for (const [, template] of both) {
    for (const [name, resource] of Object.entries(template.Resources)) {
      for (const statement of statementsOf(resource)) {
        const { Sid = '', Effect, Action, Resource, Condition, Principal } = statement;
        const isKnown = everything.has(Sid);
        if (Effect === 'Allow') {
          for (const action of listOf(Action)) {
            expect(action, name).not.toMatch(/^\*$|^(?!lightsail)\w+:\*$|BypassGovernance/);
          }
          expect(Principal, name).not.toBe('*');
          if (listOf(Resource).includes('*')) {
            expect(isKnown, `${name}: ${Sid}`).toBe(true);
            expect(Condition, `${name}: ${Sid}`).toBeDefined();
          }
        }
        if (
          resource.Type === 'AWS::IAM::ManagedPolicy' &&
          Effect === 'Allow' &&
          Sid !== 'OwnSecondProof'
        ) {
          expect(JSON.stringify(Condition), `${name}: ${Sid}`).toContain(
            '"aws:MultiFactorAuthPresent":"true"',
          );
        }
      }
      // Only the role that runs the template has full rights, for an hour and with a fresh proof.
      if (JSON.stringify(resource).includes('AdministratorAccess')) {
        expect(name).toBe('Builder');
        expect(resource.Properties.MaxSessionDuration).toBe(3600);
        expect(JSON.stringify(resource.Properties.AssumeRolePolicyDocument)).toContain(
          '"aws:MultiFactorAuthAge":"300"',
        );
      }
    }
  }
  // Holders may set the opening hours of the minute check, and no other value of it.
  const holders = statementsOf(propertiesOf(templates.second, 'WhatHoldersMayDo'));
  const parameters = holders.filter(({ Action }) => listOf(Action).join().includes('ssm:'));
  expect(JSON.stringify(parameters)).toContain('parameter/food/opening-hours');
  expect(parameters).toHaveLength(1);
});

test('NFR13.2 and NFR13.3: cost limits warn at $7.50 and $1.20, and at $5 the right to add files ends', () => {
  const limits = both.flatMap(([, template]) =>
    ofType(template, 'AWS::Budgets::Budget').map(
      ([, { Properties }]) =>
        (Properties.Budget as { BudgetLimit: { Amount: number } }).BudgetLimit.Amount,
    ),
  );
  expect(limits).toEqual([7.5, 1.2, 5]);
  expect(propertiesOf(templates.second, 'CostLimit')).toMatchObject({
    ApprovalModel: 'AUTOMATIC',
    Definition: {
      IamActionDefinition: { PolicyArn: { Ref: 'NoMoreAdding' }, Users: [{ Ref: 'ComputerAdds' }] },
    },
  });
  for (const [, template] of both) {
    for (const [name, { Properties }] of ofType(template, 'AWS::Logs::LogGroup')) {
      expect(Properties.RetentionInDays, name).toBe(30);
    }
  }
});

test('R-05: ten minutes without "finished" ring, also when Amazon hears nothing at all', () => {
  expect(propertiesOf(templates.second, 'MinuteCheckIsSilent')).toMatchObject({
    MetricName: 'MinuteCheckFinished',
    Period: 60,
    EvaluationPeriods: 10,
    TreatMissingData: 'breaching',
    AlarmActions: [{ Ref: 'Alarms' }],
  });
  expect(propertiesOf(templates.second, 'MinuteCheckTimer')).toMatchObject({
    ScheduleExpression: 'rate(1 minute)',
  });
});

test('The templates fit together: every name in them exists, also in the region where it is used', () => {
  for (const [which, template] of both) {
    const known = new Set([
      ...Object.keys(template.Resources),
      ...Object.keys(template.Parameters),
    ]);
    const check = (name: string, from: Resource | null): void => {
      const [first = ''] = name.split('.');
      if (first.startsWith('AWS::')) return;
      expect(known.has(first), `${which}: ${name}`).toBe(true);
      const needs = template.Resources[first]?.Condition;
      // Something that exists only in Mumbai can only be named there.
      if (needs !== undefined && from !== null) {
        expect([needs, 'HasPractice'], `${which}: ${name}`).toContain(from.Condition);
      }
    };
    for (const resource of Object.values(template.Resources)) {
      if (resource.Condition !== undefined) {
        expect(Object.keys(template.Conditions ?? {})).toContain(resource.Condition);
      }
      for (const one of inside(resource)) {
        if (typeof one.Ref === 'string') check(one.Ref, resource);
        const got = one['Fn::GetAtt'];
        if (Array.isArray(got)) check(String(got[0]), resource);
        const filled = one['Fn::Sub'];
        if (typeof filled === 'string') {
          for (const [, name = ''] of filled.matchAll(/\$\{(?!!)([^}]+)\}/g)) check(name, resource);
        }
      }
    }
    // Each program is built under the name by which Amazon starts it.
    for (const [name, { Properties }] of ofType(template, 'AWS::Lambda::Function')) {
      const file = String(Properties.Handler).replace('.handler', '.ts');
      expect(existsSync(join(hosting, 'small-programs', file)), name).toBe(true);
      expect(readFileSync(join(hosting, 'small-programs', file), 'utf8')).toContain(
        'export const handler',
      );
      const { Environment } = Properties as { Environment: { Variables: object } };
      const code = readFileSync(join(hosting, 'small-programs', file), 'utf8');
      for (const [, needed = ''] of code.matchAll(/need\(surroundings, '(\w+)'\)/g)) {
        expect(Object.keys(Environment.Variables), `${name}: ${needed}`).toContain(needed);
      }
    }
  }
});

// --- The files for the computer ---------------------------------------------------------------------

const filesBelow = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(app, join(entry.parentPath, entry.name)));

test('Every script can be read by bash, and stops at the first fault', () => {
  const scripts = [
    'shared/setup.sh',
    'staging/apply.sh',
    'shared/commands/food-installer',
    'shared/commands/food-app',
  ];
  for (const script of scripts) {
    execFileSync('/bin/bash', ['-n', join(hosting, script)]);
    expect(read(script), script).toMatch(/^set -euo? ?-?(o )?pipefail|^set -euo pipefail/m);
  }
  // Which ports are open is decided in one place only: the template of account 1.
  expect(read('shared/setup.sh')).not.toMatch(/\bufw\b|iptables|nft |put-instance-public-ports/);
});

test('The setup script installs every settings file that exists, and names none that does not', () => {
  const script = read('shared/setup.sh');
  for (const [, path = ''] of script.matchAll(/"\$HERE\/([\w./-]+\.?\w+)"/g)) {
    expect(existsSync(join(hosting, 'shared', path)), path).toBe(true);
  }
  const loops = ['hosting/shared/services/', 'hosting/shared/setup.sh'];
  for (const file of filesBelow(join(hosting, 'shared'))) {
    if (loops.some((beginning) => file.startsWith(beginning))) continue;
    expect(script, file).toContain(file.replace('hosting/shared/', '$HERE/'));
  }
});

/** Runs one part of the setup script. Every program that it calls only writes down how it was called. */
function runPart(name: string, answers = ''): string[] {
  const script = read('shared/setup.sh');
  const parts = [...script.matchAll(/^\w+\(\) \{\n[\s\S]*?^\}$/gm)]
    .map(([words]) => words)
    .filter((words) => /^(start_everything|apply_\w+)\(/.test(words));
  const standIns = `
    say() { echo "say $*"; }
    sleep() { :; }
    systemctl() { echo "systemctl $*"; }
    runuser() { echo "0"; }
    ${answers}`;
  return execFileSync('/bin/bash', [
    '-c',
    ['set -euo pipefail', standIns, ...parts, name].join('\n'),
  ])
    .toString()
    .trim()
    .split('\n');
}

test('A new computer never adds a full copy, or looks for versions, before a holder says so', () => {
  const calls = runPart('start_everything');
  const about = calls.filter((call) => /food-sender|food-installer|food-staging-hours/.test(call));
  // "try-restart" leaves alone what does not run.
  expect(about).toEqual([
    'systemctl try-restart food-sender food-installer.timer food-staging-hours.timer',
  ]);
  for (const page of ['hosting.md', 'restore.md']) {
    const words = readFileSync(join(app, 'docs', page), 'utf8');
    expect(words, page).toMatch(/systemctl enable --now food-sender/);
    expect(words, page).toMatch(/systemctl enable --now [^\n]*food-installer\.timer/);
  }
});

test('The web server is restarted when it does not listen where our settings say', () => {
  // There is no such place on this computer, as on one where the web server was only just installed.
  expect(runPart('apply_web_server_settings')).toEqual(['systemctl restart caddy']);
});

test('The live database is restarted only when a changed setting needs it', () => {
  const reload = 'systemctl reload postgresql@18-live';
  expect(runPart('apply_database_settings')).toEqual([reload]);
  expect(runPart('apply_database_settings', 'runuser() { echo 2; }')).toEqual([
    reload,
    'say Restarting the database, because 2 of its settings need it',
    'systemctl restart postgresql@18-live',
  ]);
});

test('A mistake in the rights or the sign-in settings leaves the old ones in place', () => {
  const script = read('shared/setup.sh');
  expect(script).not.toMatch(/rm -f \/etc\/(sudoers\.d|ssh)/);
  for (const [check, install] of [
    ['visudo --check', '/etc/sudoers.d/food-developers'],
    ['sshd -t -f', '/etc/ssh/sshd_config.d/00-food.conf'],
    ['caddy validate', '/etc/caddy/Caddyfile'],
  ] as const) {
    expect(script.indexOf(check), check).toBeGreaterThan(0);
    expect(script.indexOf(check), check).toBeLessThan(script.indexOf(install));
  }
});

test('Every program and folder that a service names really exists after a release', () => {
  const services = filesBelow(join(hosting, 'shared/services'));
  const texts = [
    ...services,
    'hosting/shared/database/live.conf',
    'hosting/shared/commands/food-app',
    'hosting/shared/commands/food-installer',
  ]
    .map((file) => readFileSync(join(app, file), 'utf8'))
    .join('\n');
  const programs = [...texts.matchAll(/dist\/program\/([\w/-]+)\.js/g)].map(
    ([, path = '']) => path,
  );
  expect(programs.length).toBeGreaterThan(5);
  for (const program of programs)
    expect(existsSync(join(app, `${program}.ts`)), program).toBe(true);
  const names = readdirSync(join(hosting, 'shared/services'));
  for (const place of [PLACES.live, PLACES.staging]) {
    expect(names).toContain(place.service);
    expect(names).toContain(`${place.databaseService}.d`);
    const service = read(`shared/services/${place.service}`);
    expect(service).toContain(`User=${place.account}\n`);
    expect(service).toContain(`${place.folder}/current/`);
    expect(service).toContain(place.settingsFile);
  }
});

test('Staging cannot see or change anything of the live app', () => {
  const service = read('shared/services/food-staging-app.service');
  const hidden = /^InaccessiblePaths=(.*)$/m.exec(service)?.[1]?.split(' ') ?? [];
  for (const path of ['/etc/food/live', '/etc/food/backups', '/var/spool/food', '/opt/food/live']) {
    expect(hidden).toContain(path);
  }
  expect(/^ReadWritePaths=(.*)$/m.exec(service)?.[1]).toBe(
    '/srv/food-staging/state /srv/food-staging/records',
  );
  for (const name of ['food-live-app', 'food-staging-app', 'food-sender']) {
    const text = read(`shared/services/${name}.service`);
    for (const line of ['NoNewPrivileges=true', 'ProtectSystem=strict', 'CapabilityBoundingSet=']) {
      expect(text, name).toContain(`${line}\n`);
    }
  }
});

test('NFR5.1 and NFR8.9: the live database saves every order to the disk, and is closed to the network', () => {
  const live = read('shared/database/live.conf');
  for (const line of [
    'fsync = on',
    'full_page_writes = on',
    'synchronous_commit = on',
    "listen_addresses = 'localhost'",
    "archive_timeout = '60s'",
    "log_statement = 'none'",
  ]) {
    expect(live).toContain(`\n${line}\n`);
  }
  // No restart, and not only with a signed-in session: passwords never work for developers.
  const ssh = read('shared/sign-in/ssh.conf');
  expect(ssh).toMatch(/^PasswordAuthentication no$/m);
  expect(ssh).toMatch(/^PermitRootLogin no$/m);
});

test('NFR8.1: the web server uses TLS 1.2 or newer, refuses large requests, and keeps no addresses', () => {
  const caddy = read('shared/web-server/Caddyfile');
  expect(caddy).toContain('protocols tls1.2 tls1.3');
  expect(caddy).toContain('max_size 50KB');
  expect(caddy).toMatch(/request delete/);
  expect(caddy).toContain('header_up X-Visitor-Address {remote_host}');
  expect(caddy.split('{').length).toBe(caddy.split('}').length);
  const page = read('shared/web-server/please-call.html');
  expect(page).not.toMatch(/<script|https?:\/\/|src=/);
  expect(page).toContain('RESTAURANT_PHONE');
});

test('The example settings are complete, so that a holder only has to fill them in', () => {
  const example = JSON.parse(readFileSync(join(app, 'settings.example.json'), 'utf8')) as object;
  expect(() => checkSettings(example)).not.toThrow();
});

test('The hours that the minute check starts with ring at any time, until a holder sets them', () => {
  const { Value } = propertiesOf(templates.second, 'OpeningHours');
  expect(readOpeningHours(String(Value))).toBeNull();
});

test('This public repository holds no secret, address, account number or phone number of ours', () => {
  const files = ['hosting', 'shared', 'server', 'web', 'database', 'scripts', 'docs']
    .filter((folder) => existsSync(join(app, folder)))
    .flatMap((folder) => filesBelow(join(app, folder)));
  expect(files.length).toBeGreaterThan(100);
  const forbidden: [string, RegExp][] = [
    ['an Amazon key', /\b(AKIA|ASIA)[A-Z0-9]{16}\b/],
    ['an account number', /\barn:aws:[\w-]*:[\w-]*:\d{12}:/],
    ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
    ['a backup key', /AGE-SECRET-KEY-(PQ-)?1[A-Z0-9]{20}/],
    ['a GitHub key', /\bgh[pousr]_\w{30}|github_pat_\w{20}/],
    ['an Indian mobile number', /\+91[ -]?[6-9]\d{4}[ -]?\d{5}\b/],
  ];
  const sample = `AKIA${'A'.repeat(16)}`;
  expect(forbidden[0]?.[1].test(sample)).toBe(true);
  for (const file of files) {
    const content = readFileSync(join(app, file), 'utf8');
    for (const [what, form] of forbidden)
      expect(form.test(content), `${what} in ${file}`).toBe(false);
  }
});
