/** @format */

import Serverless from 'serverless';
import Aws from 'serverless/plugins/aws/provider/awsProvider';

const CONFIG_KEY = 'lambda-cron';
export const BEFORE_PACKAGE_HOOK = 'before:package:initialize';
interface Functions {
	[key: string]:
		| Serverless.FunctionDefinitionHandler
		| Serverless.FunctionDefinitionImage;
}

interface PluginConfiguration {
	[key: string]: PluginConfigurationObject;
}
interface PluginConfigurationObject {
	schedule: CronScheduleBase;
	input?: Record<any, unknown>;
}

interface Hooks {
	[key: string]: () => void;
}
export enum CrontType {
	daily = 'daily',
	interval = 'interval',
	monthly = 'monthly',
	weekly = 'weekly',
	yearly = 'yearly',
}
interface CronScheduleBase {
	type: CrontType;
	params: Interval | Daily | Weekly | Monthly | Yearly;
}

interface Interval {
	unit: string;
	duration: number;
}

interface Daily {
	hour: number;
	minute?: number;
}
interface Weekly {
	day: string;
	hour?: number;
	minute?: number;
}

interface Monthly {
	day: number;
	hour?: number;
	minute?: number;
}

interface Yearly {
	month: number;
	day?: number;
	hour?: number;
	minute?: number;
}

const ALLOWED_INTERVAL_UNIT = ['minutes', 'hours', 'days'];
const ALLOWED_DAYS = [
	'sunday',
	'monday',
	'tuesday',
	'wednesday',
	'thursday',
	'friday',
	'saturday',
];

const DAYS = new Map([
	['sunday', 1],
	['monday', 2],
	['tuesday', 3],
	['wednesday', 4],
	['thursday', 5],
	['friday', 6],
	['saturday', 7],
]);

const isWholeNumber = (value: unknown, min: number, max: number): boolean =>
	Number.isInteger(value) &&
	(value as number) >= min &&
	(value as number) <= max;

export default class LambdaCronJobs {
	functions: Functions;
	service: any;
	provider: any;
	pluginConfig: PluginConfiguration;
	hooks: Hooks;
	stage: string;
	config: any;

	constructor(serverless: Serverless, options: Serverless.Options) {
		this.service = serverless.service;
		this.functions = this.service?.functions;
		this.stage = options?.stage ?? this.service.provider?.stage;
		this.provider = serverless.getProvider('aws');

		// custom is undefined when the service has no custom section
		this.pluginConfig = this.service?.custom?.[CONFIG_KEY];

		this.hooks = {
			[BEFORE_PACKAGE_HOOK]: () => this.beforePackage(),
		};
	}

	private hasCronJobs(): boolean {
		return !!(this.pluginConfig && this.stage in this.pluginConfig);
	}

	private getStageConfig(): void {
		this.config = this.pluginConfig[this.stage];
	}

	private beforePackage(): void {
		try {
			if (!this.hasCronJobs()) {
				console.log(
					`[INFO] [lambda-cron] No cron job configurations found for stage ${this.stage}`
				);
				return;
			}

			this.getStageConfig();

			for (let functionName in this.config) {
				this.addCronSchedule(functionName, this.config[functionName]);
			}
		} catch (error: any) {
			throw error;
		}
	}

	private addCronSchedule(
		functionName: string,
		cronJobConfig: PluginConfigurationObject
	): void {
		const currentFunction = this.functions?.[functionName];
		if (!currentFunction)
			throw new Error(
				`[ERROR] [lambda-cron] function "${functionName}" is not defined in the service`
			);
		currentFunction.events = currentFunction.events ?? [];
		const cronSchedules: Aws.Event[] = this.getScheduleEvent(cronJobConfig);
		// Added scheduled event to lambda
		currentFunction.events = [...currentFunction.events, ...cronSchedules];
		console.log('[INFO] [lambda-cron] scheduled cron for: ', {
			function: functionName,
			schedule: cronJobConfig.schedule,
		});
	}

	public getScheduleEvent(cronJobConfig: PluginConfigurationObject): Aws.Event[] {
		return [
			{
				schedule: {
					rate: [this.schedule(cronJobConfig?.schedule)],
					input: cronJobConfig?.input,
				},
			},
		];
	}

	private schedule(schedule: CronScheduleBase): string {
		if (!schedule) throw new Error('[ERROR] [lambda-cron] schedule can not be empty');
		const params = schedule.params ?? {};
		if (typeof params != 'object')
			throw new Error('[ERROR] [lambda-cron] Invalid param: params must be an object');

		switch (schedule.type) {
			case CrontType.interval:
				return this.scheduleInterval(params as Interval);
			case CrontType.daily:
				return this.scheduleDaily(params as Daily);
			case CrontType.weekly:
				return this.scheduleWeekly(params as Weekly);
			case CrontType.monthly:
				return this.scheduleMonthly(params as Monthly);
			case CrontType.yearly:
				return this.scheduleYearly(params as Yearly);
			default:
				throw new Error(
					'[ERROR] [lambda-cron] Invalid schedule type: cron can be scheduled with only given types: "interval", "daily", "weekly", "monthly", "yearly".'
				);
		}
	}

	private scheduleInterval(interval: Interval): string {
		if (!interval.unit || interval.duration == null)
			throw new Error(
				'[ERROR] [lambda-cron] Missing param: both "unit", "duration" are required for interval schedule'
			);
		else if (typeof interval.unit != 'string')
			throw new Error('[ERROR] [lambda-cron] Invalid param: interval unit must be a string');
		else if (!ALLOWED_INTERVAL_UNIT.includes(interval.unit))
			throw new Error(
				'[ERROR] [lambda-cron] Invalid param: Invalid unit provided. Valid units are: ' +
					ALLOWED_INTERVAL_UNIT.toString().replaceAll(',', ', ')
			);
		else if (!isWholeNumber(interval.duration, 1, Number.MAX_SAFE_INTEGER))
			throw new Error(
				'[ERROR] [lambda-cron] Invalid param: interval duration must be a whole number greater than 0'
			);

		// AWS requires the singular unit when the value is 1, e.g. rate(1 hour)
		const unit =
			interval.duration == 1 ? interval.unit.slice(0, -1) : interval.unit;
		return `rate(${interval.duration} ${unit})`;
	}

	private scheduleDaily(daily: Daily): string {
		if (!('hour' in daily))
			throw new Error('[ERROR] [lambda-cron] Missing param: hour is required for daily schedule');
		else if (!isWholeNumber(daily.hour, 0, 23))
			throw new Error(
				'[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23'
			);
		else if (daily.minute != null) {
			if (!isWholeNumber(daily.minute, 0, 59))
				throw new Error(
					'[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59'
				);
		} else {
			console.log(
				'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
			);
		}

		const hours = daily.hour;
		const minutes = daily?.minute ?? 0;
		return `cron(${minutes} ${hours} * * ? *)`;
	}

	private scheduleWeekly(weekly: Weekly): string {
		if (!weekly?.day)
			throw new Error('[ERROR] [lambda-cron] Missing param: day is required for weekly schedule');

		if (typeof weekly.day != 'string')
			throw new Error('[ERROR] [lambda-cron] Invalid param: day must be a string');

		if (!ALLOWED_DAYS.includes(weekly.day.toLowerCase()))
			throw new Error(
				'[ERROR] [lambda-cron] Invalid param: invalid day passed. Allowed values are: ' +
					ALLOWED_DAYS.toString().replaceAll(',', ', ')
			);

		if (weekly.hour != null) {
			if (!isWholeNumber(weekly.hour, 0, 23))
				throw new Error(
					'[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23'
				);
		} else
			console.log(
				'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
			);

		if (weekly.minute != null) {
			if (!isWholeNumber(weekly.minute, 0, 59))
				throw new Error(
					'[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59'
				);
		} else
			console.log(
				'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
			);

		const day = weekly.day.toLowerCase();
		const hours = weekly?.hour ?? 0;
		const minutes = weekly?.minute ?? 0;
		return `cron(${minutes} ${hours} ? * ${DAYS.get(day)} *)`;
	}

	private scheduleMonthly(monthly: Monthly): string {
		if (!('day' in monthly))
			throw new Error('[ERROR] [lambda-cron] Missing param: day is required for monthly schedule');

		if (!isWholeNumber(monthly.day, 1, 31))
			throw new Error(
				'[ERROR] [lambda-cron] Invalid param: day must be a whole number for monthly schedule between 1 and 31'
			);

		if (monthly.hour != null) {
			if (!isWholeNumber(monthly.hour, 0, 23))
				throw new Error(
					'[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23'
				);
		} else
			console.log(
				'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
			);

		if (monthly.minute != null) {
			if (!isWholeNumber(monthly.minute, 0, 59))
				throw new Error(
					'[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59'
				);
		} else
			console.log(
				'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
			);

		const day = monthly.day;
		const hours = monthly?.hour ?? 0;
		const minutes = monthly?.minute ?? 0;
		return `cron(${minutes} ${hours} ${day} * ? *)`;
	}

	private scheduleYearly(yearly: Yearly): string {
		if (!('month' in yearly))
			throw new Error('[ERROR] [lambda-cron] Missing param: month is required for yearly schedule');

		const MONTH = yearly.month;

		if (!isWholeNumber(MONTH, 1, 12))
			throw new Error('[ERROR] [lambda-cron] Invalid param: month must be a whole number between 1 and 12');

		if (yearly.day != null) {
			const maxDays = this.getMaxDays(yearly.month);
			if (!isWholeNumber(yearly.day, 1, maxDays))
				throw new Error(
					`[ERROR] [lambda-cron] Invalid param: day must be a whole number for yearly schedule between 1 and ${maxDays}`
				);
		} else
			console.log(
				'[INFO] [lambda-cron] day is not provided in params default value is set to 1st day of the month'
			);

		if (yearly.hour != null) {
			if (!isWholeNumber(yearly.hour, 0, 23))
				throw new Error(
					'[ERROR] [lambda-cron] Invalid param: hour must be a whole number between 0 and 23'
				);
		} else
			console.log(
				'[INFO] [lambda-cron] hour is not provided in params default value is set to 0'
			);

		if (yearly.minute != null) {
			if (!isWholeNumber(yearly.minute, 0, 59))
				throw new Error(
					'[ERROR] [lambda-cron] Invalid param: minute must be a whole number between 0 and 59'
				);
		} else
			console.log(
				'[INFO] [lambda-cron] minute is not provided in params default value is set to 0'
			);

		const day = yearly?.day ?? 1;
		const hours = yearly?.hour ?? 0;
		const minutes = yearly?.minute ?? 0;
		return `cron(${minutes} ${hours} ${day} ${MONTH} ? *)`;
	}

	private getMaxDays(month: number): number {
		let maxDays = 31;
		switch (month) {
			case 2:
				// The cron runs every year, so 29 is valid and only fires in leap years
				maxDays = 29;
				break;
			case 4:
			case 6:
			case 9:
			case 11:
				maxDays = 30;
				break;
		}
		return maxDays;
	}

	public isLeapYear(year: number): boolean {
		return (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;
	}
}
