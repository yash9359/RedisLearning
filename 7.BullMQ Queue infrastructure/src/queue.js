import {Queue} from "bullmq"


export const connecion ={
    host:"localhost",
    port:6379,
};


export const emailQueue =  new Queue('emails',{connection});

