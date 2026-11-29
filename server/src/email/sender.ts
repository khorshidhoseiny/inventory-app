import nodemailer, { type Transporter } from "nodemailer";

export interface EmailMessage {
	to: string;
	subject: string;
	text: string;
	html: string;
}

export interface EmailSender {
	send(message: EmailMessage): Promise<void>;
}

export interface SmtpOptions {
	host: string;
	port: number;
	secure: boolean;
	user: string;
	password: string;
	from: string;
}

export class SmtpEmailSender implements EmailSender {
	readonly #transport: Transporter;

	constructor(private readonly options: SmtpOptions) {
		this.#transport = nodemailer.createTransport({
			host: options.host,
			port: options.port,
			secure: options.secure,
			auth: { user: options.user, pass: options.password },
		});
	}

	async send(message: EmailMessage): Promise<void> {
		await this.#transport.sendMail({ from: this.options.from, ...message });
	}
}

export class MemoryEmailSender implements EmailSender {
	readonly messages: EmailMessage[] = [];

	async send(message: EmailMessage): Promise<void> {
		this.messages.push(message);
	}
}
