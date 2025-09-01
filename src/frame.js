class Frame{
    constructor(cl,basePointer) {
        this.cl = cl;
        this.ip = -1;
        this.basePointer = basePointer; // 帧指针 指向当前栈帧的底部
    }
    instructions(){
        return this.cl.fn.instructions;
    }
}

export {
    Frame
}