export class PlaybookNotFoundError extends Error {
  constructor(message: string = "Playbook not found or access denied") {
    super(message);
    this.name = "PlaybookNotFoundError";
  }
}

export class RuleNotFoundError extends Error {
  constructor(message: string = "Rule not found or access denied") {
    super(message);
    this.name = "RuleNotFoundError";
  }
}

export class PlaybookAccessDeniedError extends Error {
  constructor(message: string = "Access denied to playbook") {
    super(message);
    this.name = "PlaybookAccessDeniedError";
  }
}
