/** @format */
// command : npm run test --silent false --colors
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import LambdaCronJobs, { BEFORE_PACKAGE_HOOK, CrontType } from './index';

const INFO = '[INFO] [lambda-cron]';
const ERROR = '[ERROR] [lambda-cron]';

let logSpy: jest.SpiedFunction<typeof console.log>;

beforeEach(() => {
	jest.restoreAllMocks();
	logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
});

const getInstance = (service: any = {}) =>
	new LambdaCronJobs(
		{
			service: { provider: { name: 'aws', stage: 'dev' }, ...service },
			getProvider: () => ({ name: 'aws' }),
		} as any,
		{} as any
	);

const runHook = (service?: any) => getInstance(service).hooks[BEFORE_PACKAGE_HOOK]();

// Runs the plugin for a service with one function, "hello"
const runSchedule = (schedule: any, hello: any = { events: [] }, input?: any) =>
	runHook({
		custom: { 'lambda-cron': { dev: { hello: { schedule, input } } } },
		functions: { hello },
	});

// An Error object makes toThrow compare the whole message
const expectError = (schedule: any, message: string) =>
	expect(() => runSchedule(schedule)).toThrow(new Error(`${ERROR} ${message}`));

describe('Service config', () => {
	it.each([undefined, null, {}])('logs when the custom section is %p', (custom) => {
		runHook({ custom });
		expect(logSpy.mock.calls).toEqual([
			[`${INFO} No cron job configurations found for stage dev`],
		]);
	});

	it.each([{ hello: {} }, undefined])(
		'rejects a function that is missing from functions: %p',
		(functions) => {
			const custom = { 'lambda-cron': { dev: { helo: { schedule: {} } } } };
			expect(() => runHook({ custom, functions })).toThrow(
				new Error(`${ERROR} function "helo" is not defined in the service`)
			);
		}
	);

	it('rejects a function without cron config', () => {
		const custom = { 'lambda-cron': { dev: { hello: null } } };
		expect(() => runHook({ custom, functions: { hello: {} } })).toThrow(
			new Error(`${ERROR} schedule can not be empty`)
		);
	});

	it.each([
		{ events: undefined, expected: [] },
		{ events: [{ sns: 'topic' }], expected: [{ sns: 'topic' }] },
	])('adds the schedule after existing events: $events', ({ events, expected }) => {
		const hello: any = { events };
		const input = { key: 'value' };

		runSchedule({ type: 'daily', params: { hour: 16, minute: 16 } }, hello, input);
		expect(hello.events).toEqual([
			...expected,
			{ schedule: { rate: ['cron(16 16 * * ? *)'], input } },
		]);
	});
});

describe('Valid schedules', () => {
	const DEFAULT_LOGS: Record<string, string> = {
		day: `${INFO} day is not provided in params default value is set to 1st day of the month`,
		hour: `${INFO} hour is not provided in params default value is set to 0`,
		minute: `${INFO} minute is not provided in params default value is set to 0`,
	};

	const schedules: {
		type: string;
		params: any;
		defaults: string[];
		rate: string;
	}[] = [
		{ type: 'interval', params: { unit: 'minutes', duration: 20 }, defaults: [], rate: 'rate(20 minutes)' },
		{ type: 'interval', params: { unit: 'hours', duration: 2 }, defaults: [], rate: 'rate(2 hours)' },
		{ type: 'interval', params: { unit: 'days', duration: 2 }, defaults: [], rate: 'rate(2 days)' },
		{ type: 'interval', params: { unit: 'minutes', duration: 1 }, defaults: [], rate: 'rate(1 minute)' },
		{ type: 'interval', params: { unit: 'hours', duration: 1 }, defaults: [], rate: 'rate(1 hour)' },
		{ type: 'interval', params: { unit: 'days', duration: 1 }, defaults: [], rate: 'rate(1 day)' },

		{ type: 'daily', params: { hour: 2 }, defaults: ['minute'], rate: 'cron(0 2 * * ? *)' },
		{ type: 'daily', params: { hour: 0, minute: 0 }, defaults: [], rate: 'cron(0 0 * * ? *)' },
		{ type: 'daily', params: { hour: 23, minute: 59 }, defaults: [], rate: 'cron(59 23 * * ? *)' },

		{ type: 'weekly', params: { day: 'sunday' }, defaults: ['hour', 'minute'], rate: 'cron(0 0 ? * 1 *)' },
		{ type: 'weekly', params: { day: 'monday', hour: 2 }, defaults: ['minute'], rate: 'cron(0 2 ? * 2 *)' },
		{ type: 'weekly', params: { day: 'friday', minute: 2 }, defaults: ['hour'], rate: 'cron(2 0 ? * 6 *)' },
		{ type: 'weekly', params: { day: 'Saturday', hour: 15, minute: 45 }, defaults: [], rate: 'cron(45 15 ? * 7 *)' },

		{ type: 'monthly', params: { day: 1 }, defaults: ['hour', 'minute'], rate: 'cron(0 0 1 * ? *)' },
		{ type: 'monthly', params: { day: 2, hour: 15 }, defaults: ['minute'], rate: 'cron(0 15 2 * ? *)' },
		{ type: 'monthly', params: { day: 12, minute: 34 }, defaults: ['hour'], rate: 'cron(34 0 12 * ? *)' },
		{ type: 'monthly', params: { day: 31, hour: 15, minute: 45 }, defaults: [], rate: 'cron(45 15 31 * ? *)' },

		{ type: 'yearly', params: { month: 2 }, defaults: ['day', 'hour', 'minute'], rate: 'cron(0 0 1 2 ? *)' },
		{ type: 'yearly', params: { month: 2, minute: 3 }, defaults: ['day', 'hour'], rate: 'cron(3 0 1 2 ? *)' },
		{ type: 'yearly', params: { month: 2, hour: 3 }, defaults: ['day', 'minute'], rate: 'cron(0 3 1 2 ? *)' },
		{ type: 'yearly', params: { month: 2, hour: 3, minute: 10 }, defaults: ['day'], rate: 'cron(10 3 1 2 ? *)' },
		{ type: 'yearly', params: { month: 1, day: 31 }, defaults: ['hour', 'minute'], rate: 'cron(0 0 31 1 ? *)' },
		{ type: 'yearly', params: { month: 12, day: 12, minute: 34 }, defaults: ['hour'], rate: 'cron(34 0 12 12 ? *)' },
		{ type: 'yearly', params: { month: 4, day: 30, hour: 15 }, defaults: ['minute'], rate: 'cron(0 15 30 4 ? *)' },
		{ type: 'yearly', params: { month: 2, day: 29, hour: 15, minute: 45 }, defaults: [], rate: 'cron(45 15 29 2 ? *)' },
	];

	it.each(schedules)('$type $params gives $rate', ({ type, params, defaults, rate }) => {
		const schedule = { type, params };
		const hello: any = { events: [] };

		runSchedule(schedule, hello);
		expect(hello.events).toEqual([{ schedule: { rate: [rate] } }]);
		expect(logSpy.mock.calls).toEqual([
			...defaults.map((name) => [DEFAULT_LOGS[name]]),
			[`${INFO} scheduled cron for: `, { function: 'hello', schedule }],
		]);
	});

	it('CrontType values match the schedule types', () => {
		expect(CrontType).toEqual({
			daily: 'daily',
			interval: 'interval',
			monthly: 'monthly',
			weekly: 'weekly',
			yearly: 'yearly',
		});
	});
});

describe('Invalid schedules', () => {
	it.each([null, undefined])('rejects schedule %p', (schedule) => {
		expectError(schedule, 'schedule can not be empty');
	});

	it.each(['invalid', undefined])('rejects type %p', (type) => {
		expectError(
			{ type, params: { hour: 1 } },
			'Invalid schedule type: cron can be scheduled with only given types: "interval", "daily", "weekly", "monthly", "yearly".'
		);
	});

	it('rejects params that are not an object', () => {
		expectError({ type: 'daily', params: 'hour' }, 'Invalid param: params must be an object');
	});

	it.each([
		{ type: 'interval', message: 'both "unit", "duration" are required for interval schedule' },
		{ type: 'daily', message: 'hour is required for daily schedule' },
		{ type: 'weekly', message: 'day is required for weekly schedule' },
		{ type: 'monthly', message: 'day is required for monthly schedule' },
		{ type: 'yearly', message: 'month is required for yearly schedule' },
	])('$type without required params is rejected', ({ type, message }) => {
		for (const params of [undefined, null, {}])
			expectError({ type, params }, `Missing param: ${message}`);
	});

	it.each([
		{ type: 'interval', params: { duration: 5 }, message: 'both "unit", "duration" are required for interval schedule' },
		{ type: 'interval', params: { unit: 'minutes' }, message: 'both "unit", "duration" are required for interval schedule' },
		{ type: 'daily', params: { hour: null }, message: 'hour is required for daily schedule' },
	])('$type $params is missing a param', ({ type, params, message }) => {
		expectError({ type, params }, `Missing param: ${message}`);
	});

	it.each([
		{ unit: 2, message: 'interval unit must be a string' },
		{ unit: 'second', message: 'Invalid unit provided. Valid units are: minutes, hours, days' },
	])('interval rejects unit $unit', ({ unit, message }) => {
		expectError({ type: 'interval', params: { unit, duration: 3 } }, `Invalid param: ${message}`);
	});

	it.each(['invalid', -5, 0, 0.5])('interval rejects duration %p', (duration) => {
		expectError(
			{ type: 'interval', params: { unit: 'minutes', duration } },
			'Invalid param: interval duration must be a whole number greater than 0'
		);
	});

	it.each([
		{ day: 2, message: 'day must be a string' },
		{
			day: 'someday',
			message:
				'invalid day passed. Allowed values are: sunday, monday, tuesday, wednesday, thursday, friday, saturday',
		},
	])('weekly rejects day $day', ({ day, message }) => {
		expectError({ type: 'weekly', params: { day } }, `Invalid param: ${message}`);
	});

	it.each(['sunday', 0, 32, 1.5])('monthly rejects day %p', (day) => {
		expectError(
			{ type: 'monthly', params: { day } },
			'Invalid param: day must be a whole number for monthly schedule between 1 and 31'
		);
	});

	it.each(['jan', 0, 13, 1.5])('yearly rejects month %p', (month) => {
		expectError(
			{ type: 'yearly', params: { month } },
			'Invalid param: month must be a whole number between 1 and 12'
		);
	});

	it.each([
		{ month: 1, day: 'sun', max: 31 },
		{ month: 1, day: 0, max: 31 },
		{ month: 3, day: 32, max: 31 },
		{ month: 4, day: 31, max: 30 },
		{ month: 2, day: 30, max: 29 },
	])('yearly rejects day $day in month $month', ({ month, day, max }) => {
		expectError(
			{ type: 'yearly', params: { month, day } },
			`Invalid param: day must be a whole number for yearly schedule between 1 and ${max}`
		);
	});

	describe.each([
		{ type: 'daily', params: { hour: 1 } },
		{ type: 'weekly', params: { day: 'sunday' } },
		{ type: 'monthly', params: { day: 2 } },
		{ type: 'yearly', params: { month: 2 } },
	])('$type time', ({ type, params }) => {
		it.each(['2', '', -1, 24, 2.5])('rejects hour %p', (hour) => {
			expectError(
				{ type, params: { ...params, hour } },
				'Invalid param: hour must be a whole number between 0 and 23'
			);
		});

		it.each(['2', '', -1, 60, 2.5])('rejects minute %p', (minute) => {
			expectError(
				{ type, params: { ...params, minute } },
				'Invalid param: minute must be a whole number between 0 and 59'
			);
		});
	});
});
