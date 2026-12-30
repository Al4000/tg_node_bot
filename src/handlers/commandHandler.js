/**
 * Обработчик команд бота
 * Централизует логику обработки команд
 */

const { logger } = require('../services/logger');
const { errorHandler } = require('../services/errorHandler');
const { randomArray } = require('../utils/helpers');
const { getLineUp, getSquads, getSquadsTournament } = require('../commands');
const { GREETINGS, ANSWERS } = require('../const');
const config = require('../config');

// Личные сообщения основного админа пересылаются в рабочий чат отдельным
// обработчиком. Не выполняем команды в личке повторно, иначе ответ приходит
// в личный чат (например, «Сегодня голяк»), а команда уже отрабатывает в группе.
const isForwardedPrivateMessage = (msg) =>
    msg?.chat?.type === 'private' && msg?.from?.id === config.bot.adminId;

class CommandHandler {
    constructor(bot, db) {
        this.bot = bot;
        this.db = db;
        this.setupCommands();
    }
    
    setupCommands() {
        // Команда приветствия
        this.registerCommand(/\/zdarovadenis/, this.handleGreeting);
        
        // Команда состава
        this.registerCommand(/\/sostav/, this.handleLineUp);
        
        // Команда разделения на команды (только для админа)
        this.registerCommand(/\/denispodeli/, this.handleSquads);
        
        // Команда турнира (только для админа)
        this.registerCommand(/\/turnir/, this.handleTournament);
        
        // Команда подсказки
        this.registerCommand(/\/podskazhi/, this.handleHint);
        
        // Команда отмены (только для админа)
        this.registerCommand(/\/галяотмена/, this.handleCancel);
    }

    /**
     * Регистрирует команду, исключая личные сообщения основного админа:
     * они пересылаются в рабочий чат отдельным обработчиком.
     */
    registerCommand(pattern, handler) {
        this.bot.onText(pattern, (msg) => {
            if (!isForwardedPrivateMessage(msg)) {
                handler.call(this, msg);
            }
        });
    }
    
    /**
     * Обрабатывает команду приветствия
     * @param {Object} msg - Сообщение
     */
    handleGreeting(msg) {
        try {
            const text = randomArray(GREETINGS);
            this.bot.sendMessage(msg?.chat?.id, text);
            logger.info('Отправлено приветствие', { chatId: msg?.chat?.id });
        } catch (error) {
            const errorMessage = errorHandler.handleError(error, { command: 'greeting' });
            if (errorMessage) {
                this.bot.sendMessage(msg?.chat?.id, errorMessage);
            }
        }
    }
    
    /**
     * Обрабатывает команду состава
     * @param {Object} msg - Сообщение
     */
    handleLineUp(msg) {
        try {
            const message = getLineUp(msg, this.db);
            this.bot.sendMessage(msg?.chat?.id, message, { parse_mode: 'HTML' });
            logger.info('Отправлен состав', { chatId: msg?.chat?.id, playersCount: this.db.length });
        } catch (error) {
            const errorMessage = errorHandler.handleError(error, { command: 'lineup' });
            if (errorMessage) {
                this.bot.sendMessage(msg?.chat?.id, errorMessage);
            }
        }
    }
    
    /**
     * Обрабатывает команду разделения на команды
     * @param {Object} msg - Сообщение
     */
    handleSquads(msg) {
        try {
            const message = getSquads(msg, this.db);
            if (message) {
                this.bot.sendMessage(msg?.chat?.id, message, { parse_mode: 'HTML' });
                logger.info('Отправлены составы команд', { chatId: msg?.chat?.id, playersCount: this.db.length });
            }
        } catch (error) {
            const errorMessage = errorHandler.handleError(error, { command: 'squads' });
            if (errorMessage) {
                this.bot.sendMessage(msg?.chat?.id, errorMessage);
            }
        }
    }
    
    /**
     * Обрабатывает команду турнира
     * @param {Object} msg - Сообщение
     */
    handleTournament(msg) {
        try {
            if (msg?.from?.id === config.bot.adminId) {
                const message = getSquadsTournament(msg, this.db);
                if (message) {
                    this.bot.sendMessage(msg?.chat?.id, message, { parse_mode: 'HTML' });
                    logger.info('Отправлены составы турнира', { chatId: msg?.chat?.id, playersCount: this.db.length });
                }
            }
        } catch (error) {
            const errorMessage = errorHandler.handleError(error, { command: 'tournament' });
            if (errorMessage) {
                this.bot.sendMessage(msg?.chat?.id, errorMessage);
            }
        }
    }
    
    /**
     * Обрабатывает команду подсказки
     * @param {Object} msg - Сообщение
     */
    handleHint(msg) {
        try {
            const text = randomArray(ANSWERS);
            this.bot.sendMessage(msg?.chat?.id, text);
            logger.info('Отправлена подсказка', { chatId: msg?.chat?.id });
        } catch (error) {
            const errorMessage = errorHandler.handleError(error, { command: 'hint' });
            if (errorMessage) {
                this.bot.sendMessage(msg?.chat?.id, errorMessage);
            }
        }
    }
    
    /**
     * Обрабатывает команду отмены (только для админа)
     * @param {Object} msg - Сообщение
     */
    handleCancel(msg) {
        try {
            if (msg?.from?.id === config.bot.adminId) {
                // Очищаем базу данных
                this.db.length = 0;
                
                // Отправляем GIF отмены
                const { gifs } = require('../const');
                const video = randomArray(gifs.cancel);
                this.bot.sendDocument(config.bot.chatId, video);
                
                logger.info('Выполнена отмена матча', { adminId: msg?.from?.id });
            }
        } catch (error) {
            const errorMessage = errorHandler.handleError(error, { command: 'cancel' });
            if (errorMessage) {
                this.bot.sendMessage(msg?.chat?.id, errorMessage);
            }
        }
    }
}

module.exports = { CommandHandler };
