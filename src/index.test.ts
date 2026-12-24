/** @format */
// command : npm run test --silent false --colors
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { BEFORE_PACKAGE_HOOK, CrontType } from './index';
import LambdaCronJobs from './index';

const getLambdaCronInstance = (schedule: any = null) => {
	const serverlessConfiguration = {
		service: {
			provider: {
				name: 'aws',
				stage: 'dev',
			},
			custom: {
				'lambda-cron': {
					dev: {
						hello: { schedule },
					},
				},
			},
			functions: {
				hello: {
					handler: '.src/handler.hello',
					name: 'hello',
					events: [],
				},
			},
		},
		getProvider: () => ({ name: 'aws' }),
	} as unknown as any;

	return new LambdaCronJobs(serverlessConfiguration, {} as any);
};

const slsConfigWithoutPluginConfig = {
	service: {
		provider: {
			name: 'aws',
			stage: 'dev',
		},
	},
	getProvider: () => ({ name: 'aws' }),
} as unknown as any;

describe('Simple Validation', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('No cron config', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementationOnce(() => {});
		const lambdaCron = new LambdaCronJobs(
			slsConfigWithoutPluginConfig,
			{} as any
		);
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith(
			'[INFO] [lambda-cron] No cron job configurations found for stage dev'
		);
	});

	it('Schedule can not be empty', () => {
		const lambdaCron = getLambdaCronInstance();
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] schedule can not be empty');
	});

	it('Schedule type is invalid', () => {
		const lambdaCron = getLambdaCronInstance({ type: 'invalid' });
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid schedule type: cron can be scheduled with only given types: "interval", "daily", "weekly", "monthly", "yearly".'
		);
	});
});

describe('Interval based schedule', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});
	// for schedule object validation
	it('unit is not provided', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				duration: 5,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Missing param: both "unit", "duration" are required for interval schedule'
		);
	});

	it('duration is not provided', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				unit: 'minute',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Missing param: both "unit", "duration" are required for interval schedule'
		);
	});

	it('wrong unit type', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				unit: 2,
				duration: 3,
			},
		});

		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: interval unit must be a string');
	});

	it('wrong unit provided', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				unit: 'second',
				duration: 4,
			},
		});

		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: Invalid unit provided. Valid units are: minutes, hours, days'
		);
	});

	it('wrong duration type provided', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				unit: 'minutes',
				duration: 'invalid',
			},
		});

		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: interval duration must be a whole number greater than 0');
	});

	it('valid schedule cron job for every 20 minutes', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				unit: 'minutes',
				duration: 20,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { unit: 'minutes', duration: 20 }, type: 'interval' },
		});
	});

	it('valid schedule cron job for every 2 hours', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				unit: 'hours',
				duration: 2,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { unit: 'hours', duration: 2 }, type: 'interval' },
		});
	});

	it('valid schedule cron job for every 2 days', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'interval',
			params: {
				unit: 'days',
				duration: 2,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { unit: 'days', duration: 2 }, type: 'interval' },
		});
	});
});

describe('Daily Schedule', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});
	it('Missing param: hour', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Missing param: hour is required for daily schedule');
	});

	it('Invalid param: hour is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour less then 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour greater than 23', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: 24,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: minute is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: 2,
				minute: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute less than 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: 0,
				minute: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute greater than 59', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: 2,
				minute: 61,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Valid: minute not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: 2,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
	});

	it('Valid: minute and hour provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'daily',
			params: {
				hour: 2,
				minute: 30,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { hour: 2, minute: 30 }, type: 'daily' },
		});
	});
});

describe('Weekly Schedule', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});
	it('Missing param: day', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Missing param: day is required for weekly schedule');
	});

	it('Invalid param: day must be string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 2,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: day must be a string');
	});

	it('Invalid param: invalid day passed', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'someday',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: invalid day passed. Allowed values are: sunday, monday, tuesday, wednesday, thursday, friday, saturday'
		);
	});

	it('Invalid param: hour is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour less then 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour greater than 23', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: 24,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: minute is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: 2,
				minute: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute less than 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: 0,
				minute: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute greater than 59', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: 2,
				minute: 61,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Valid: hour and minute not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();

		expect(logSpy.mock.calls).toHaveLength(3);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy.mock.calls[1][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 'sunday' }, type: 'weekly' },
		});
	});

	it('Valid: minute is not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: 2,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(2);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 'sunday', hour: 2 }, type: 'weekly' },
		});
	});

	it('Valid: hour is not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly' as unknown as CrontType,
			params: {
				day: 'sunday',
				minute: 2,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(2);
		expect(logSpy).toHaveBeenCalledWith(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 'sunday', minute: 2 }, type: 'weekly' },
		});
	});

	it('Valid: Every Sunday at 15:45', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'weekly',
			params: {
				day: 'sunday',
				hour: 15,
				minute: 45,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: {
				params: { day: 'sunday', hour: 15, minute: 45 },
				type: 'weekly',
			},
		});
	});
});

describe('monthly Schedule', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});
	it('Missing param: day', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Missing param: day is required for monthly schedule');
	});

	it('Invalid param: day must be number', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 'sunday',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for monthly schedule between 1 and 31'
		);
	});

	it('Invalid param: day less than 1', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 0,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for monthly schedule between 1 and 31'
		);
	});

	it('Invalid param: day greater than 31', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 32,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for monthly schedule between 1 and 31'
		);
	});

	it('Invalid param: hour is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 2,
				hour: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour less then 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 2,
				hour: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour greater than 23', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 2,
				hour: 24,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: minute is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 2,
				hour: 2,
				minute: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute less than 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 2,
				hour: 0,
				minute: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute greater than 59', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 2,
				hour: 2,
				minute: 60,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Valid: hour and minute not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly' as unknown as CrontType,
			params: {
				day: 3,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(3);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy.mock.calls[1][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 3 }, type: 'monthly' },
		});
	});

	it('Valid: minute is not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly' as unknown as CrontType,
			params: {
				day: 2,
				hour: 15,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(2);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 2, hour: 15 }, type: 'monthly' },
		});
	});

	it('Valid: hour is not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly',
			params: {
				day: 12,
				minute: 34,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(2);
		expect(logSpy).toHaveBeenCalledWith(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 12, minute: 34 }, type: 'monthly' },
		});
	});

	it('Valid: Every 15th at 15:45', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'monthly' as unknown as CrontType,
			params: {
				day: 15,
				hour: 15,
				minute: 45,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();

		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 15, hour: 15, minute: 45 }, type: 'monthly' },
		});
	});

	it('Valid: Every 16th at 16:16', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const slsConfigWithFunctionWithoutEvents = {
			service: {
				provider: {
					name: 'aws',
					stage: 'dev',
				},
				custom: {
					'lambda-cron': {
						dev: {
							hello: {
								schedule: {
									type: 'monthly' as unknown as CrontType,
									params: {
										day: 16,
										hour: 16,
										minute: 16,
									},
								},
							},
						},
					},
				},
				functions: {
					hello: {
						handler: '.src/handler.hello',
						name: 'hello',
					},
				},
			},
			getProvider: () => ({ name: 'aws' }),
		} as unknown as any;
		const lambdaCron = new LambdaCronJobs(
			slsConfigWithFunctionWithoutEvents,
			{} as any
		);
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { day: 16, hour: 16, minute: 16 }, type: 'monthly' },
		});
	});
});

describe('Yearly Schedule', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});
	it('Missing param: month', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Missing param: month is required for yearly schedule');
	});

	it('Invalid param: month must be number', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 'jan',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: month must be a whole number between 1 and 12');
	});

	it('Invalid param: month less than 1', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 0,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: month must be a whole number between 1 and 12');
	});

	it('Invalid param: month greater than 12', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 13,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: month must be a whole number between 1 and 12');
	});

	it('Invalid param: day must be a number', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 1,
				day: 'sun',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for yearly schedule between 1 and 31'
		);
	});

	it('Invalid param: day is 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 1,
				day: 0,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for yearly schedule between 1 and 31'
		);
	});

	it('Invalid param: day less than 1', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 1,
				day: 0,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for yearly schedule between 1 and 31'
		);
	});

	it('Invalid param: day greater than 31', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 3,
				day: 32,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for yearly schedule between 1 and 31'
		);
	});

	it('Invalid param: day greater than 30 for 30 day month', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 4,
				day: 32,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for yearly schedule between 1 and 30'
		);
	});

	it('Invalid param: day greater than 29 in feb', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 30,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow(
			'[ERROR] [lambda-cron] Invalid param: day must be a whole number for yearly schedule between 1 and 29'
		);
	});

	it('Invalid param: hour is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 2,
				hour: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour less then 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 2,
				hour: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: hour greater than 23', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 2,
				hour: 24,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23');
	});

	it('Invalid param: minute is string', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 2,
				hour: 2,
				minute: '2',
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute less than 0', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 2,
				hour: 0,
				minute: -1,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Invalid param: minute greater than 59', () => {
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 2,
				hour: 2,
				minute: 60,
			},
		});
		expect(() => {
			lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		}).toThrow('[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59');
	});

	it('Valid: day, hour and minute not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly' as unknown as CrontType,
			params: {
				month: 2,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(4);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] day is not provided in params default value is set to 1st day of the month'
		);
		expect(logSpy.mock.calls[1][0]).toBe(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy.mock.calls[2][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { month: 2 }, type: 'yearly' },
		});
	});

	it('Valid: day and hour not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly' as unknown as CrontType,
			params: {
				month: 2,
				minute: 3,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(3);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] day is not provided in params default value is set to 1st day of the month'
		);
		expect(logSpy.mock.calls[1][0]).toBe(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { month: 2, minute: 3 }, type: 'yearly' },
		});
	});

	it('Valid: day and minute not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly' as unknown as CrontType,
			params: {
				month: 2,
				hour: 3,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(3);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] day is not provided in params default value is set to 1st day of the month'
		);
		expect(logSpy.mock.calls[1][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { month: 2, hour: 3 }, type: 'yearly' },
		});
	});

	it('Valid: day not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly' as unknown as CrontType,
			params: {
				month: 2,
				hour: 3,
				minute: 10,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(2);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] day is not provided in params default value is set to 1st day of the month'
		);

		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { month: 2, hour: 3, minute: 10 }, type: 'yearly' },
		});
	});

	it('Valid: hour and minute not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly' as unknown as CrontType,
			params: {
				month: 2,
				day: 3,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(3);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy.mock.calls[1][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { month: 2, day: 3 }, type: 'yearly' },
		});
	});

	it('Valid: hour is not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly',
			params: {
				month: 2,
				day: 12,
				minute: 34,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(2);
		expect(logSpy).toHaveBeenCalledWith(
			'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { month: 2, day: 12, minute: 34 }, type: 'yearly' },
		});
	});

	it('Valid: minute is not provided', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const lambdaCron = getLambdaCronInstance({
			type: 'yearly' as unknown as CrontType,
			params: {
				month: 2,
				day: 2,
				hour: 15,
			},
		});

		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy.mock.calls).toHaveLength(2);
		expect(logSpy.mock.calls[0][0]).toBe(
			'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
		);
		expect(logSpy).toHaveBeenLastCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: { params: { month: 2, day: 2, hour: 15 }, type: 'yearly' },
		});
	});

	it('Valid: Every 29th feb at 15:45 in any year', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

		const lambdaCron = getLambdaCronInstance({
			type: 'yearly' as unknown as CrontType,
			params: {
				month: 2,
				day: 29,
				hour: 15,
				minute: 45,
			},
		});
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();

		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: {
				type: 'yearly',
				params: { month: 2, day: 29, hour: 15, minute: 45 },
			},
		});
	});

	it('Valid: Every 16th of Feb at 16:16', () => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
		const slsConfigWithFunctionWithoutEvents = {
			service: {
				provider: {
					name: 'aws',
					stage: 'dev',
				},
				custom: {
					'lambda-cron': {
						dev: {
							hello: {
								schedule: {
									type: 'yearly' as unknown as CrontType,
									params: {
										month: 2,
										day: 16,
										hour: 16,
										minute: 16,
									},
								},
							},
						},
					},
				},
				functions: {
					hello: {
						handler: '.src/handler.hello',
						name: 'hello',
					},
				},
			},
			getProvider: () => ({ name: 'aws' }),
		} as unknown as any;
		const lambdaCron = new LambdaCronJobs(
			slsConfigWithFunctionWithoutEvents,
			{} as any
		);
		lambdaCron.hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenCalledWith('[INFO] [lambda-cron] scheduled cron for: ', {
			function: 'hello',
			schedule: {
				params: { month: 2, day: 16, hour: 16, minute: 16 },
				type: 'yearly',
			},
		});
	});
});

describe('Leap year', () => {
	it.each([
		{ year: 2000, expected: true },
		{ year: 2024, expected: true },
		{ year: 1000, expected: false },
		{ year: 2025, expected: false },
	])('isLeapYear($year) returns $expected', ({ year, expected }) => {
		const lambdaCron = getLambdaCronInstance();

		expect(lambdaCron.isLeapYear(year)).toBe(expected);
	});
});

describe('Generated schedule', () => {
	const getRate = (schedule: any) => {
		jest.spyOn(console, 'log').mockImplementation(() => {});
		const [event] = getLambdaCronInstance().getScheduleEvent({ schedule });
		return (event.schedule as { rate: string[] }).rate[0];
	};

	it.each([
		{ unit: 'minutes', duration: 1, expected: 'rate(1 minute)' },
		{ unit: 'hours', duration: 1, expected: 'rate(1 hour)' },
		{ unit: 'days', duration: 1, expected: 'rate(1 day)' },
		{ unit: 'hours', duration: 2, expected: 'rate(2 hours)' },
	])('$duration $unit gives $expected', ({ unit, duration, expected }) => {
		expect(getRate({ type: 'interval', params: { unit, duration } })).toBe(
			expected
		);
	});

	it.each([
		{ type: CrontType.interval, params: { unit: 'days', duration: 2 }, expected: 'rate(2 days)' },
		{ type: CrontType.daily, params: { hour: 23, minute: 59 }, expected: 'cron(59 23 * * ? *)' },
		{ type: CrontType.weekly, params: { day: 'sunday', hour: 0 }, expected: 'cron(0 0 ? * 1 *)' },
		{ type: CrontType.monthly, params: { day: 31 }, expected: 'cron(0 0 31 * ? *)' },
		{ type: CrontType.yearly, params: { month: 2, day: 29 }, expected: 'cron(0 0 29 2 ? *)' },
	])('CrontType.$type gives $expected', ({ type, params, expected }) => {
		expect(getRate({ type, params })).toBe(expected);
	});

	it.each([
		{ type: 'interval', params: { unit: 'minutes', duration: -5 }, message: 'interval duration must be a whole number greater than 0' },
		{ type: 'interval', params: { unit: 'minutes', duration: 0 }, message: 'interval duration must be a whole number greater than 0' },
		{ type: 'interval', params: { unit: 'minutes', duration: 0.5 }, message: 'interval duration must be a whole number greater than 0' },
		{ type: 'daily', params: { hour: 2.5 }, message: 'hour must be a whole number between 0 and 23' },
		{ type: 'weekly', params: { day: 'sunday', hour: '' }, message: 'hour must be a whole number between 0 and 23' },
		{ type: 'monthly', params: { day: 1.5 }, message: 'day must be a whole number for monthly schedule between 1 and 31' },
		{ type: 'yearly', params: { month: 1.5 }, message: 'month must be a whole number between 1 and 12' },
	])('$type with $params is rejected', ({ type, params, message }) => {
		expect(() => getRate({ type, params })).toThrow(
			`[ERROR] [lambda-cron] Invalid param: ${message}`
		);
	});

	it.each([
		{ schedule: { type: 'interval' }, message: 'Missing param: both "unit", "duration" are required' },
		{ schedule: { type: 'daily' }, message: 'Missing param: hour is required' },
		{ schedule: { type: 'weekly' }, message: 'Missing param: day is required' },
		{ schedule: { type: 'monthly', params: null }, message: 'Missing param: day is required' },
		{ schedule: { type: 'yearly' }, message: 'Missing param: month is required' },
		{ schedule: { type: 'daily', params: 'hour' }, message: 'Invalid param: params must be an object' },
		{ schedule: { params: { hour: 1 } }, message: 'Invalid schedule type' },
	])('incomplete config $schedule is rejected', ({ schedule, message }) => {
		expect(() => getRate(schedule)).toThrow(`[ERROR] [lambda-cron] ${message}`);
	});
});

describe('Service config', () => {
	const getInstance = (service: any) =>
		new LambdaCronJobs(
			{
				service: { provider: { name: 'aws', stage: 'dev' }, ...service },
				getProvider: () => ({ name: 'aws' }),
			} as any,
			{} as any
		);
	const pluginConfig = (config: any) => ({ 'lambda-cron': { dev: config } });
	const schedule = { type: 'daily', params: { hour: 1 } };

	it.each([undefined, null, {}])('custom section is %p', (custom) => {
		const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

		getInstance({ custom }).hooks[BEFORE_PACKAGE_HOOK]();
		expect(logSpy).toHaveBeenLastCalledWith(
			'[INFO] [lambda-cron] No cron job configurations found for stage dev'
		);
	});

	it.each([{ hello: {} }, undefined])(
		'configured function is missing from functions: %p',
		(functions) => {
			const lambdaCron = getInstance({
				custom: pluginConfig({ helo: { schedule } }),
				functions,
			});
			expect(() => lambdaCron.hooks[BEFORE_PACKAGE_HOOK]()).toThrow(
				'[ERROR] [lambda-cron] function "helo" is not defined in the service'
			);
		}
	);

	it('function has no cron config', () => {
		const lambdaCron = getInstance({
			custom: pluginConfig({ hello: null }),
			functions: { hello: {} },
		});
		expect(() => lambdaCron.hooks[BEFORE_PACKAGE_HOOK]()).toThrow(
			'[ERROR] [lambda-cron] schedule can not be empty'
		);
	});
});
