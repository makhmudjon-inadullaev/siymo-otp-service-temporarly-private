/**
 * Minimal TypeScript declarations for the "asterisk-manager" npm package.
 * Full upstream docs: https://github.com/mscdex/asterisk-manager
 */
declare module 'asterisk-manager' {
  import { EventEmitter } from 'events';

  export interface AmiAction {
    Action: string;
    [key: string]: string | number | boolean | undefined;
  }

  export interface AmiResponse {
    response: string;
    message?: string;
    [key: string]: string | undefined;
  }

  class AsteriskManager extends EventEmitter {
    constructor(
      port: number,
      host: string,
      username: string,
      password: string,
      events?: boolean | string,
    );

    /** Keep the connection alive and auto-reconnect on drop */
    keepConnected(): void;

    /** Disconnect from AMI */
    disconnect(): void;

    /**
     * Send an AMI action.
     * @param action  Key/value map – must include `Action`.
     * @param callback  Called with (err, response).
     */
    action(
      action: AmiAction,
      callback?: (err: Error | null, res: AmiResponse) => void,
    ): void;

    /** Whether the socket is currently connected */
    connected: boolean;
  }

  export = AsteriskManager;
}
