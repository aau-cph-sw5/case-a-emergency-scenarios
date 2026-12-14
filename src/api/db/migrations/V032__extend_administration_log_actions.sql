ALTER TABLE administration_logs
    DROP CONSTRAINT administration_logs_action_check,
    ADD CONSTRAINT administration_logs_action_check CHECK (action IN (
        'ACCOUNT_CREATED',
        'ACCOUNT_UPDATED',
        'ACCOUNT_DELETED',
        'SCENARIO_CREATED',
        'SCENARIO_UPDATED',
        'SCENARIO_DELETED',
        'SCENARIO_RESTORED'
    ));
