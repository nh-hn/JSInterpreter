// repl/repl.js
import readline from "node:readline";
import { TokenType } from "./token.js";
import {Lexer} from "./lexer.js";
import {Parser} from "./parser.js";
import {evalMonkey,newEnvironment} from "./evaluator.js";
import {MonkeyNull} from "./object.js";

const PROMPT = ">> ";
const env = newEnvironment();


const MONKEY_FACE = `            
            __,__
    .--. .-"     "-. .--.
  /.. \/ .-..-.  \/.. \ 
 | |  '|  /   Y   \  |'  | |
 | \   \\  \\ 0 | 0 /  /   / |
  \\ '-,\\.-"""""""-./, -' /
   ''-' /_   ^ ^   _\\ '-''
       |  \\._   _./  |
       \\   \\ '~' /   /
        '._ '-=-' _.'
           '-----'
`

const printParserErrors = (outputStream, errors) => {
    outputStream.write(MONKEY_FACE)
    outputStream.write('Woops! We ran into some monkey business here!\n')
    outputStream.write(' parser errors:\n')
    errors.forEach((msg) => outputStream.write('\t' + msg + '\n'))
}

function start(input = process.stdin, output = process.stdout) {
    const rl = readline.createInterface({
        input,
        output,
        prompt: PROMPT,
    });

    rl.prompt();

    rl.on("line", (line) => {
        const l = new Lexer(line);
        const parser = new Parser(l);
        const program = parser.parseProgram();
        if(parser.getError().length !== 0){
            printParserErrors(output,parser.getError())
            rl.prompt();
            return;
        }
        const evaluated = evalMonkey(program,env)
        if(!(evaluated instanceof MonkeyNull)){
            output.write(evaluated.inspect())
            output.write('\n');
        }
        rl.prompt();
    });

    rl.on("close", () => {
        console.log("Bye!");
        process.exit(0);
    });
}



start()
