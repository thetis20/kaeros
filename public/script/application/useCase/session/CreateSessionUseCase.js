const Session = require("../../entity/Session");
const StepRepository = require("../../port/repository/StepRepository");
const { v4: uuidv4 } = require('uuid');

class CreateSessionUseCase {
    /**
     * @param {StepRepository} stepRepository 
     * @param {GetThemeUseCase} getThemeUseCase
     */
    constructor(
        stepRepository,
        getThemeUseCase
    ) {
        this.stepRepository = stepRepository;
        this.getThemeUseCase = getThemeUseCase;
    }

    /**
     * @param {Workflow} workflow
     * @return {Session} 
     */
    async execute(workflow) {
        const steps = await this.stepRepository.getByWorkflowId(workflow.id);
        const theme = await this.getThemeUseCase.execute(workflow.themeId);
        const session = new Session(uuidv4(), workflow, steps);
        session.theme = theme ? {
            id: theme.id,
            name: theme.name,
            imageBackground: theme.imageBackground,
            dubbingBackground: theme.dubbingBackground
        } : null;
        return session;
    }
}

module.exports = CreateSessionUseCase;