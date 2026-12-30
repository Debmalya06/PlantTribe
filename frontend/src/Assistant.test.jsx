import {test, expect, vi} from "vitest";
import {fireEvent, render, screen, cleanup} from "@testing-library/react";
import {QueryClientProvider} from "@tanstack/react-query";
import {api, cache} from "./ui";
import Assistant from "./Assistant";

test("sends a plant question, copies the reply and keeps an unsuccessful follow-up", async () => {
  const history = [];
  const copy = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", {clipboard:{writeText:copy}});
  vi.spyOn(api,"get").mockImplementation(async path=>({data:
    path.startsWith("/plants") ? [{id:3,name:"Tulsi"}] :
    path.endsWith("/messages") ? [...history] : {enabled:true,threads:[]}
  }));
  const post=vi.spyOn(api,"post").mockResolvedValueOnce({data:{id:8}})
    .mockImplementationOnce(async (_,body)=>{
      history.push({id:1,question:body.question,answer:"Check the soil first."});
      return {data:{answer:history[0].answer}};
    }).mockRejectedValueOnce({response:{status:429,data:{chatError:"PROVIDER_429"}}});
  try {
    render(<QueryClientProvider client={cache}><Assistant /></QueryClientProvider>);
    await screen.findByText("Tulsi");
    fireEvent.change(screen.getByLabelText("Plant"),{target:{value:"3"}});
    fireEvent.click(screen.getByText("Watering"));
    const send=screen.getByLabelText("Send question");
    fireEvent.click(send);
    await screen.findByText("Check the soil first.");
    expect(post).toHaveBeenCalledWith("/ai/conversations",{plantId:3});
    fireEvent.click(screen.getByText("Copy answer"));
    await screen.findByText("Copied");
    expect(copy).toHaveBeenCalledWith("Check the soil first.");
    fireEvent.change(screen.getByRole("textbox"),{target:{value:"How often?"}});
    fireEvent.click(send);
    await screen.findByRole("alert");
    expect(screen.getByRole("textbox").value).toBe("How often?");
    expect(post).toHaveBeenCalledTimes(3);
  } finally {
    cleanup(); cache.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  }
});

test("garden lookup refreshes saved plants without sending a chat message", async () => {
  const post = vi.spyOn(api,"post").mockRejectedValue(new Error("Unexpected AI request"));
  let garden = [];
  vi.spyOn(api,"get").mockImplementation(async path => ({
    data: path.startsWith("/plants") ? garden : {enabled:true,threads:[]}
  }));
  try {
    render(<QueryClientProvider client={cache}><Assistant /></QueryClientProvider>);
    await screen.findByText(/What’s happening/);
    await vi.waitFor(()=>expect(screen.getByText("Show my plants").disabled).toBe(false));
    garden = [{id:4,name:"Jade"}];
    fireEvent.click(screen.getByText("Show my plants"));
    expect((await screen.findByRole("listitem")).textContent).toBe("Jade");
    garden = [];
    fireEvent.change(screen.getByRole("textbox"),{target:{value:"my current plannts"}});
    fireEvent.click(screen.getByRole("button",{name:"Send question"}));
    await screen.findByText("No plants saved yet.");
    expect(post).not.toHaveBeenCalled();
  } finally {
    cleanup();
    cache.clear();
    vi.restoreAllMocks();
  }
});
