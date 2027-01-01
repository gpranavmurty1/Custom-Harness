import { isIPv4, isIPv6 } from 'node:net';
import * as z from 'zod/mini';
import { indiaTime } from '../../shared/india-time.ts';
import { sendWarning } from '../amazon/amazon.ts';
import { amazonOf, need, real, type On } from './surroundings.ts';

/**
 * The door to the computer, in account 1. It opens port 22 for one internet address, and closes it after
 * 2 hours. Every 15 minutes it also looks at the processor's savings.
 *
 * Amazon cannot limit its right to one port. So this program always sets the complete list: 80 and 443
 * for everyone, plus at most one address for 22. Nothing that it is told can open anything else.
 */
const OPEN_FOR = 2 * 3_600_000;
const SAVINGS_LINE = 40;
const REMIND_EVERY_HOURS = 6;

const askShape = z.object({ open: z.optional(z.string()), close: z.optional(z.boolean()) });
const portsShape = z.object({
  portStates: z.array(
    z.object({ fromPort: z.number(), toPort: z.number(), state: z.optional(z.string()) }),
  ),
});
const operationsShape = z.object({
  operations: z.optional(
    z.array(z.object({ operationType: z.string(), createdAt: z.number(), status: z.string() })),
  ),
});
const savingsShape = z.object({
  metricData: z.optional(
    z.array(z.object({ average: z.optional(z.number()), timestamp: z.number() })),
  ),
});

interface Port {
  fromPort: number;
  toPort: number;
  protocol: 'tcp';
  cidrs?: string[];
  ipv6Cidrs?: string[];
}
const everyone = (port: number): Port => ({
  fromPort: port,
  toPort: port,
  protocol: 'tcp',
  cidrs: ['0.0.0.0/0'],
  ipv6Cidrs: ['::/0'],
});

export async function door(asked: unknown, on: On): Promise<string> {
  const { surroundings, now } = on;
  const amazon = amazonOf(surroundings, undefined, on.fetchIt);
  const instanceName = need(surroundings, 'COMPUTER');
  const warn = (words: string): Promise<void> =>
    sendWarning(amazon, need(surroundings, 'WARNINGS'), words);
  const lightsail = (what: string, body: object): Promise<unknown> =>
    amazon.json('lightsail', `Lightsail_20161128.${what}`, body);
  // Lightsail has two lists, for older and for newer internet addresses. This sets both.
  const setPorts = (developer?: Port): Promise<unknown> =>
    lightsail('PutInstancePublicPorts', {
      instanceName,
      portInfos: [everyone(80), everyone(443), ...(developer === undefined ? [] : [developer])],
    });

  const ask = askShape.safeParse(asked);
  if (!ask.success) throw new Error('Ask like this: {"open": "203.0.113.5"}');
  if (ask.data.open !== undefined) {
    // One single address. A range or a name is not accepted.
    const address = ask.data.open.trim();
    if (!isIPv4(address) && !isIPv6(address)) {
      throw new Error('Give one internet address, such as {"open": "203.0.113.5"}');
    }
    await setPorts({
      fromPort: 22,
      toPort: 22,
      protocol: 'tcp',
      // The other list is named and left empty, so that Amazon does not fill it with "everyone".
      cidrs: isIPv4(address) ? [`${address}/32`] : [],
      ipv6Cidrs: isIPv6(address) ? [`${address}/128`] : [],
    });
    return `The door is open until ${indiaTime(new Date(now().getTime() + OPEN_FOR)).slice(11, 16)} in India`;
  }
  if (ask.data.close === true) {
    await setPorts();
    return 'The door is closed';
  }

  const did: string[] = [];
  const ports = portsShape.parse(await lightsail('GetInstancePortStates', { instanceName }));
  const isRight = (port: number): boolean => port === 80 || port === 443;
  const others = ports.portStates.filter(
    ({ fromPort, toPort, state }) =>
      state !== 'closed' && !(fromPort === toPort && isRight(fromPort)),
  );
  if (others.length > 0) {
    // Amazon itself remembers when the ports were changed last. If nobody can say when, it closes.
    const { operations = [] } = operationsShape.parse(
      await lightsail('GetOperationsForResource', { resourceName: instanceName }),
    );
    const changedAt = operations
      .filter(({ operationType }) => operationType === 'PutInstancePublicPorts')
      .reduce((latest, { createdAt }) => Math.max(latest, createdAt * 1000), 0);
    const isOnlyTheDoor = others.every(({ fromPort, toPort }) => fromPort === 22 && toPort === 22);
    if (!isOnlyTheDoor || now().getTime() - changedAt >= OPEN_FOR) {
      await setPorts();
      did.push('The door is closed');
    }
    if (!isOnlyTheDoor) {
      await warn(
        'A port was open that should never be. The door program has closed it. Find out why',
      );
    }
  }

  const quarter = 15 * 60;
  const until = Math.floor(now().getTime() / 1000);
  const savings = savingsShape.parse(
    await lightsail('GetInstanceMetricData', {
      instanceName,
      metricName: 'BurstCapacityPercentage',
      period: quarter,
      startTime: until - 3 * quarter,
      endTime: until,
      unit: 'Percent',
      statistics: ['Average'],
    }),
  );
  const values = (savings.metricData ?? [])
    .sort((a, b) => a.timestamp - b.timestamp)
    .flatMap(({ average }) => (average === undefined ? [] : [average]));
  const [latest, before] = [values.at(-1), values.at(-2)];
  if (latest !== undefined && latest < SAVINGS_LINE) {
    // When it falls below the line, and then every 6 hours. This program has no memory of its own.
    const [hour = 0, minute = 0] = indiaTime(now()).slice(11, 16).split(':').map(Number);
    const isReminder = hour % REMIND_EVERY_HOURS === 0 && minute < 15;
    if (before === undefined || before >= SAVINGS_LINE || isReminder) {
      await warn(
        `The processor's savings are at ${Math.round(latest)}%. At zero, the app becomes slow. See docs/repair.md`,
      );
      did.push('Warned about the savings');
    }
  }
  return did.join('. ') || 'Nothing to do';
}

export const handler = (asked: unknown): Promise<string> => door(asked, real());
