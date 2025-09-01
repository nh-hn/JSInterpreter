import {Opcode, make, Instructions,readOperands,lookup,readUint8} from '../src/code.js'


//测试指令生成
function testMake() {
    const tests = [
        {
            op: Opcode.OpConstant,
            operands: [65534],
            expected: [Opcode.OpConstant, 255, 254],
        },
        {
            op:Opcode.OpAdd,
            operands:[],
            expected: [Opcode.OpAdd]
        },
        {
            op: Opcode.OpGetLocal,
            operands: [255],
            expected: [Opcode.OpGetLocal, 255],
        },
        {
            op: Opcode.OpClosure,
            operands: [65534, 255],
            expected: [Opcode.OpClosure, 255, 254, 255],
        },
    ]

    for (let tt of tests) {
        let instruction = make(tt.op, ...tt.operands)

        if (instruction.length !== tt.expected.length) {
            console.error(
                `instruction has wrong length. want=${tt.expected.length}, got=${instruction.length}`
            )
        }

        for (let i = 0; i < tt.expected.length; i++) {
            let b = tt.expected[i]
            if (instruction[i] !== tt.expected[i]) {
                console.error(
                    `wrong byte at pos ${i}. want=${b}, got=${instruction[i]}`
                )
            }
        }
    }
}

//检查字节码的序列化形式
function testInstructionString(){
    const instructions = [
        make(Opcode.OpAdd),
        make(Opcode.OpGetLocal, 1),
        make(Opcode.OpConstant,2),
        make(Opcode.OpConstant,65535),
        make(Opcode.OpClosure, 65535, 255),
    ]
    const expected = `0000 OpAdd
0001 OpGetLocal 1
0003 OpConstant 2
0006 OpConstant 65535
0009 OpClosure 65535 255
`
    let concatted = []
    for (let ins of instructions) {
        concatted = new Instructions(...concatted,...ins)
    }
    if(concatted.toString() !== expected){
        console.error(`instructions wrongly formatted.\nwant="${expected}\ngot="${concatted.toString()}"`)
    }
}

//测试读取操作数
function testReadOperands(){
    const tests = [
        {
            op: Opcode.OpConstant,
            operands:[65535],
            bytesRead:2,
        },
        {
            op: Opcode.OpGetLocal,
            operands: [255],
            bytesRead: 1,
        },
        {
            op: Opcode.OpClosure,
            operands: [65535, 255],
            bytesRead: 3,
        },
    ]

    for (let tt of tests) {
        //生成指令
        const instruction = make(tt.op, ...tt.operands)
        //查找操作码定义
        const def = lookup(tt.op)
        if(!def){
            console.error(`definition not found: opcode ${tt.op} undefined`)
            return
        }
        //读取操作数
        const {operands,offset} = readOperands(def,instruction.slice(1))
        if(offset !== tt.bytesRead){
            console.error(`offset wrong,want=${tt.bytesRead},got=${offset}`)
            return;
        }

        for (let i = 0; i < tt.operands.length; i++) {
            const want = tt.operands[i]
            if(operands[i] !== want){
                console.error(`operand wrong, want=${want},got=${operands[i]}`)
            }
        }
    }
}



function main() {
    testMake()
    testInstructionString()
    testReadOperands()
    console.log('All code tests passed!')
}

main()
