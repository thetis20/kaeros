const Workflow = require("../../entity/Workflow");

class ValidAudioUseCase {

    /**
     * @param {Workflow} workflow
     * @return {Workflow}
     */
    execute(workflow) {
        if (!workflow.name || typeof workflow.name !== 'string') {
            throw new Error('Invalid workflow name');
        }

        return workflow
    }
}

module.exports = ValidAudioUseCase